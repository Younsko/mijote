export interface AvatarProfile {
  id: string;
  label: string;
  src: string;
  accentBg: string;
}

export const AVATAR_PROFILES: AvatarProfile[] = [
  { id: 'clara', label: 'Clara', src: './assets/avatars/clara.jpg', accentBg: '#F4A08E' },
  { id: 'thomas', label: 'Thomas', src: './assets/avatars/thomas.jpg', accentBg: '#84A25E' },
  { id: 'henri', label: 'Henri', src: './assets/avatars/henri.jpg', accentBg: '#FBD160' },
  { id: 'jeanne', label: 'Jeanne', src: './assets/avatars/jeanne.jpg', accentBg: '#938EC8' },
  { id: 'amina', label: 'Amina', src: './assets/avatars/amina.jpg', accentBg: '#938EC8' },
  { id: 'moussa', label: 'Moussa', src: './assets/avatars/moussa.jpg', accentBg: '#FBD160' },
  { id: 'fatou', label: 'Fatou', src: './assets/avatars/fatou.jpg', accentBg: '#F4A08E' },
  { id: 'sofia', label: 'Sofia', src: './assets/avatars/sofia.jpg', accentBg: '#F4A08E' },
  { id: 'mateo', label: 'Mateo', src: './assets/avatars/mateo.jpg', accentBg: '#938EC8' },
  { id: 'kenji', label: 'Kenji', src: './assets/avatars/kenji.jpg', accentBg: '#84A25E' },
  { id: 'mei', label: 'Mei', src: './assets/avatars/mei.jpg', accentBg: '#F7BFA8' },
  { id: 'nadia', label: 'Nadia', src: './assets/avatars/nadia.jpg', accentBg: '#E28470' },
];

export function getAvatarProfile(avatarId?: string): AvatarProfile {
  return AVATAR_PROFILES.find((a) => a.id === avatarId) ?? AVATAR_PROFILES[0];
}

export function getAvatarSrc(avatarId?: string): string {
  return getAvatarProfile(avatarId).src;
}
