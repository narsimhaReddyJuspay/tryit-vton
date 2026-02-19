"use client";

import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";

interface Props {
  label?: string;
  onImage: (base64: string) => void;
  preview?: string | null;
  className?: string;
}

export default function ImageUploader({
  label = "Drop image here or click to upload",
  onImage,
  preview,
  className = "",
}: Props) {
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  // Sync local preview with parent preview prop
  useEffect(() => {
    if (preview === null) {
      setLocalPreview(null);
    }
  }, [preview]);

  const onDrop = useCallback(
    (files: File[]) => {
      const file = files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setLocalPreview(result);
        onImage(result);
      };
      reader.readAsDataURL(file);
    },
    [onImage]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    maxFiles: 1,
    multiple: false,
  });

  const src = preview ?? localPreview;

  return (
    <div
      {...getRootProps()}
      className={`
        relative rounded-xl cursor-pointer
        transition-colors duration-200 overflow-hidden
        ${src ? "border-2 border-gray-200" : "border-2 border-dashed"}
        ${isDragActive ? "border-brand-500 bg-brand-50" : src ? "border-gray-200" : "border-gray-300 hover:border-brand-400"}
        ${className}
      `}
      style={{ minHeight: '100%' }}
    >
      <input {...getInputProps()} />

      {src ? (
        <img
          src={src}
          alt="Uploaded"
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-6 text-center text-gray-500">
          <svg
            className="w-10 h-10 mb-2 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 16v-8m0 0l-3 3m3-3l3 3M4 20h16a2 2 0 002-2V6a2 2 0 00-2-2H4a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <p className="text-sm">{label}</p>
        </div>
      )}
    </div>
  );
}
