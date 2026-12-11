import client from './client'

// PUT /users/me/profile — обновить свой профиль (avatar, bio, socials, languages, username, name)
export const updateMyProfile = async (payload) => {
  const { data } = await client.put('/users/me/profile', payload)
  return data.data
}

// PUT /users/me/tour-seen — тур вкладки увиден ("student.vocab") или "off" — больше не показывать
export const markTourSeen = async (key) => {
  const { data } = await client.put('/users/me/tour-seen', { key })
  return data.data
}
