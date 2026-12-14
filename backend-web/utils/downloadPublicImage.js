import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

const maxBytes = 32 * 1024 * 1024;
const maxRedirects = 3;
const globalIPv6 = ipaddr.parse("2000::");

export function parsePublicImageUrl(source) {
  if (typeof source !== "string" || source.length > 2048) return null;
  try {
    const url = new URL(source);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.port ||
      !url.hostname.includes(".") || isIP(url.hostname)
    ) return null;
    return url;
  } catch {
    return null;
  }
}

function isPublicAddress({ address }) {
  const ip = ipaddr.process(address);
  return ip.range() === "unicast" &&
    (ip.kind() === "ipv4" || ip.match(globalIPv6, 3));
}

function publicLookup(hostname, options, callback) {
  lookup(hostname, { all: true }).then((addresses) => {
    const valid = addresses.filter(({ family }) => !options.family || family === options.family);
    if (!valid.length || addresses.some((address) => !isPublicAddress(address))) {
      throw new Error("Image origin must resolve to a public address");
    }
    // Node connects to these validated addresses without another DNS lookup.
    if (options.all) callback(null, valid);
    else callback(null, valid[0].address, valid[0].family);
  }).catch(callback);
}

function openImage(url, signal) {
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    request(url, {
      lookup: publicLookup,
      agent: false,
      signal,
      headers: {
        Accept: "image/*",
        "Accept-Encoding": "identity",
        "User-Agent": "PlantDB-ImagePreview/1.0",
      },
    }, resolve).once("error", reject).end();
  });
}

export async function downloadPublicImage(url) {
  const signal = AbortSignal.timeout(12_000);
  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const response = await openImage(url, signal);
    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      response.destroy();
      const target = response.headers.location;
      url = target && parsePublicImageUrl(new URL(target, url).href);
      if (!url) throw new Error("Invalid image redirect");
      continue;
    }

    const contentType = response.headers["content-type"]?.split(";")[0] || "";
    if (
      response.statusCode !== 200 ||
      (contentType && !/^image\//i.test(contentType) && contentType !== "application/octet-stream") ||
      Number(response.headers["content-length"]) > maxBytes
    ) {
      response.destroy();
      throw new Error("Unsupported image response");
    }

    let size = 0;
    const chunks = [];
    for await (const chunk of response) {
      size += chunk.length;
      if (size > maxBytes) throw new Error("Image file exceeds size limit");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks, size);
  }
  throw new Error("Too many image redirects");
}
