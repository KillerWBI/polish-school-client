import i18n from '../i18n'
// Загружает файл на Cloudinary напрямую из браузера.
// Требует: VITE_CLOUDINARY_CLOUD_NAME и VITE_CLOUDINARY_UPLOAD_PRESET (unsigned preset).
export async function uploadToCloudinary(file) {
  const cloudName    = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

  if (!cloudName || !uploadPreset) {
    // Подробность — разработчику в консоль, человеку — понятное сообщение на его языке
    console.error('Cloudinary не настроен: заполните VITE_CLOUDINARY_CLOUD_NAME и VITE_CLOUDINARY_UPLOAD_PRESET')
    throw new Error(i18n.t('common:uploadError'))
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', uploadPreset)

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    { method: 'POST', body: formData }
  )

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    console.error('Cloudinary:', err.error?.message)
    throw new Error(i18n.t('common:uploadError'))
  }

  const data = await res.json()
  return data.secure_url
}
