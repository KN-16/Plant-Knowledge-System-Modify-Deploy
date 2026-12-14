const notFound = (_req, res) =>
  res.status(404).json({ success: false, message: "Không tìm thấy tài nguyên." });

const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status = error.code === "LIMIT_FILE_SIZE"
    ? 413
    : error.status ?? (res.statusCode >= 400 ? res.statusCode : 500);

  if (status >= 500) console.error(req.method, req.path, error.name);
  const message = error.code === "LIMIT_FILE_SIZE"
    ? "Mỗi ảnh được tải lên tối đa 10 MB."
    : status >= 500
      ? "Máy chủ chưa thể xử lý yêu cầu."
      : error.expose === false
        ? "Yêu cầu không hợp lệ."
        : error.type === "entity.parse.failed"
          ? "Nội dung gửi đi không đúng định dạng."
          : error.message;

  res.status(status).json({ success: false, message });
};

import fs from "fs";

const cleanupUploadedFilesOnError = async (err, req, res, next) => {
  try {
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const filePath = file.path; // multer đã lưu sẵn full path
        try {
          await fs.promises.unlink(filePath);
        } catch (unlinkErr) {
          console.error("Không thể xóa file:", filePath);
        }
      }
    }

    if (req.file) {
      try {
        await fs.promises.unlink(req.file.path);
      } catch (unlinkErr) {
        console.error("Không thể xóa file:", req.file.path);
      }
    }
  } catch (cleanupError) {
    console.error("Cleanup error:", cleanupError);
  }

  next(err); // chuyển tiếp sang error handler chính
};
export { notFound, errorHandler, cleanupUploadedFilesOnError };
