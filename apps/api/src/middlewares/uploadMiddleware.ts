import multer from "multer";
import { v2 as cloudinary, UploadApiOptions } from "cloudinary";
import sharp from "sharp";
import { AppError } from "./errorHandlerMiddleware.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = multer.memoryStorage();

const fileFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        "Format file tidak didukung! Hanya gambar (JPG, PNG, WEBP) dan PDF yang diperbolehkan.",
        400,
      ) as any,
      false,
    );
  }
};

const imageOnlyFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        "Format gambar tidak didukung! Hanya JPG, PNG, dan WEBP yang diperbolehkan.",
        400,
      ) as any,
      false,
    );
  }
};

const spreadsheetOnlyFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  const allowedMimeTypes = [
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ];
  const isAllowedExt = /\.(csv|xlsx)$/i.test(file.originalname);

  if (allowedMimeTypes.includes(file.mimetype) || isAllowedExt) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        "Format file tidak didukung! Hanya file .csv dan .xlsx yang diperbolehkan.",
        400,
      ) as any,
      false,
    );
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const uploadImageOnly = multer({
  storage,
  fileFilter: imageOnlyFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const uploadSpreadsheetOnly = multer({
  storage,
  fileFilter: spreadsheetOnlyFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const compressImage = async (buffer: Buffer): Promise<Buffer> => {
  return sharp(buffer)
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
};

export const uploadToCloudinary = async (
  fileBuffer: Buffer,
  folder: string = "products",
  mimeType: string = "image/jpeg",
): Promise<{ imageUrl: string; publicId: string }> => {
  const isPdf = mimeType === "application/pdf";

  const finalBuffer = isPdf ? fileBuffer : await compressImage(fileBuffer);

  return new Promise((resolve, reject) => {
    const uploadOptions: UploadApiOptions = {
      folder,
      resource_type: isPdf ? "raw" : "image",
      ...(isPdf ? {} : { format: "webp" }),
    };

    const stream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error || !result) return reject(error);
        resolve({
          imageUrl: result.secure_url,
          publicId: result.public_id,
        });
      },
    );
    stream.end(finalBuffer);
  });
};

export const deleteFromCloudinary = async (
  publicId: string,
  resourceType: "image" | "raw" = "image",
): Promise<void> => {
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

export const extractPublicIdFromUrl = (url: string): string | null => {
  try {
    const regex = /\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/;
    const match = url.match(regex);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};
