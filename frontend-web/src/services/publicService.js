import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15_000,
});

const metadata = new Map();
const viewRequests = new Map();

function trackView(path, params) {
  const key = "plantdb.view:" + JSON.stringify([path, params]);
  try {
    if (sessionStorage.getItem(key)) return;
  } catch {
    // Storage can be disabled by the browser.
  }
  if (viewRequests.has(key)) return;
  const request = api.post(path, null, { params }).then(() => {
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      // The record remains usable without view tracking.
    }
  }).catch(() => {}).finally(() => viewRequests.delete(key));
  viewRequests.set(key, request);
}

function loadMetadata(path, params) {
  const key = JSON.stringify([path, params]);
  if (!metadata.has(key)) {
    const request = api.get(path, { params }).then(({ data }) => data).catch((error) => {
      metadata.delete(key);
      throw error;
    });
    metadata.set(key, request);
  }
  return metadata.get(key);
}

const publicService = {
  getHomeData: async (signal) => {
    const response = await api.get("/public/home-data", { signal });
    return response.data;
  },
  // API Lấy danh sách kèm Filter
  getVarietiesList: async (params, signal) => {
    const response = await api.get("/public/varieties", { params, signal });
    return response.data;
  },
  // API Lấy dữ liệu So sánh
  getCompareData: async (ids, signal) => {
    const response = await api.post("/public/varieties/compare", { ids }, { signal });
    return response.data;
  },
  getUIEnumMapping: () => loadMetadata("/taxonomy/varieties/ui-options"),
  getBotanicalTerms: () => loadMetadata("/public/botanical-terms"),
  fetchAllItems: async (type) => {
    const res = await api.get(`/taxonomy/${type}/all`);
    return res.data;
  },
  fetchProvinces: async () => {
    const res = await api.get(`/taxonomy/varieties/provinces`);
    return res.data;
  },
  getTaxonomyTree: async (params, signal) => {
    const res = await api.get("/public/taxonomy-tree/branches", { params, signal });
    return res.data;
  },
  getVarietyDetail: async (id, signal) => {
    const response = await api.get(`/public/varieties/${id}`, { signal });
    return response.data;
  },
  incrementView: (id) => trackView("/public/varieties/" + id + "/view"),
  incrementTaxonomyView: (id, rank) =>
    trackView("/public/taxonomy/detail/" + id + "/view", { rank }),
  aiSearchImage: async (imageBase64, bbox, parts, signal) => {
    const response = await api.post("/ai/search", { imageBase64, bbox, parts }, { signal });
    return response.data;
  },
  getTaxonomyPageSmartSelectOptions: ({ model_get, lang_priority }) =>
    loadMetadata("/public/taxonomy/smart-select-options", {
      model_get,
      lang_priority: lang_priority.join(","),
    }),
  getTaxonomyList: async (params, signal) => {
    const response = await api.get("/public/taxonomy", { params, signal });
    return response.data;
  },
  getCompareDataTaxonomy: async (ids, rank, signal) => {
    const response = await api.post("/public/taxonomy/compare", {
      ids,
      rank: rank,
    }, { signal });
    return response.data;
  },
  getTaxonomyDetail: async (id, rank, signal) => {
    // Gọi phương thức GET truyền kèm Query Parameter động theo chuẩn cấu trúc phân tầng
    const response = await api.get(`/public/taxonomy/detail/${id}`, {
      params: { rank },
      signal,
    });
    return response.data;
  },
  getTaxonomyTreeSmartSelectOptions: () =>
    loadMetadata("/public/taxonomy-tree/smart-select-options"),
};

export default publicService;
