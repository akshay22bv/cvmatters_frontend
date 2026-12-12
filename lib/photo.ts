/** Crop a picked image to a small square JPEG data URL, so it can live in the CV data. */
export function squarePhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("That file is not a photo this browser can use."));
      image.onload = () => {
        const size = 360;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Could not prepare that photo."));
          return;
        }
        const scale = Math.max(size / image.width, size / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        const encoded = canvas.toDataURL("image/jpeg", 0.82);
        if (encoded.length > 180000) {
          reject(new Error("That photo is too large. Try a smaller one."));
          return;
        }
        resolve(encoded);
      };
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}
