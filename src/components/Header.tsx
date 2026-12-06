import React, { useEffect, useState } from 'react';
import { getAvatarProfile } from '../domain/avatars';

export type AppRoute =
  | { name: 'kitchen' }
  | { name: 'zone'; zoneId: 'fridge' | 'freezer' | 'cupboard' | 'pantry' | 'drawers' | 'countertop' }
  | { name: 'recipes' }
  | { name: 'recipe-detail'; recipeId: string }
  | { name: 'shopping' }
  | { name: 'receipt' };

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenSettings: () => void;
  shoppingCount: number;
  avatarId?: string;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  onNavigate,
  onOpenSettings,
  shoppingCount,
  avatarId,
}) => {
  const isKitchen = route.name === 'kitchen' || route.name === 'zone' || route.name === 'receipt';
  const isRecipes = route.name === 'recipes' || route.name === 'recipe-detail';
  const isShopping = route.name === 'shopping';
  const avatar = getAvatarProfile(avatarId);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar.src]);

  return (
    <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-black/5">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-3 sm:px-8 gap-1">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'kitchen' })}
          className="inline-flex items-center gap-2 text-xl sm:text-2xl font-extrabold tracking-tight text-[#151515] hover:opacity-80 transition-opacity cursor-pointer shrink-0"
          aria-label="mijoté, retour à la cuisine"
        >
          <img
            src="./assets/logo-icon.png"
            alt=""
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg object-cover shrink-0 shadow-xs"
          />
          <span>mijoté</span>
        </button>

        <nav aria-label="Navigation principale" className="flex items-center gap-1 sm:gap-8">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'kitchen' })}
            aria-current={isKitchen ? 'page' : undefined}
            className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-[15px] font-semibold transition-colors cursor-pointer ${
              isKitchen
                ? 'text-[#151515] bg-[#FAF4EC]'
                : 'text-[#66615B] hover:text-[#151515]'
            }`}
          >
            Cuisine
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'recipes' })}
            aria-current={isRecipes ? 'page' : undefined}
            className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-[15px] font-semibold transition-colors cursor-pointer ${
              isRecipes
                ? 'text-[#151515] bg-[#FAF4EC]'
                : 'text-[#66615B] hover:text-[#151515]'
            }`}
          >
            Recettes
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'shopping' })}
            aria-current={isShopping ? 'page' : undefined}
            className={`relative inline-flex items-center whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-full text-xs sm:text-[15px] font-semibold transition-colors cursor-pointer ${
              isShopping
                ? 'text-[#151515] bg-[#FAF4EC]'
                : 'text-[#66615B] hover:text-[#151515]'
            }`}
          >
            Courses
            {shoppingCount > 0 && (
              <span
                className="ml-1 sm:ml-1.5 inline-flex items-center justify-center min-w-[18px] sm:min-w-[20px] h-[18px] sm:h-5 px-1 sm:px-1.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#FBD160] text-[#151515]"
                aria-label={`${shoppingCount} articles à acheter`}
              >
                {shoppingCount}
              </span>
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ouvrir les paramètres alimentaires et de cuisine"
          style={!imgFailed ? undefined : { backgroundColor: avatar.accentBg }}
          className="h-9 w-9 sm:h-10 sm:w-10 rounded-full overflow-hidden ring-2 ring-[#FAF4EC] hover:ring-[#938EC8] transition-all cursor-pointer shrink-0 flex items-center justify-center font-extrabold text-sm text-white"
        >
          {!imgFailed ? (
            <img
              key={avatar.src}
              src={avatar.src}
              alt={`Profil ${avatar.label}`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{avatar.label[0]}</span>
          )}
        </button>
      </div>
    </header>
  );
};
