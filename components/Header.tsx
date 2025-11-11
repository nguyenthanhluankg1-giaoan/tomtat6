import React, { useState, useRef, useEffect } from 'react';
import { BrainCircuitIcon } from './icons/BrainCircuitIcon';
import { RefreshIcon } from './icons/RefreshIcon';
import { KeyIcon } from './icons/KeyIcon';
import { User } from '../types';

interface HeaderProps {
  onReset: () => void;
  user: User | null;
  onLogout: () => void;
  onChangeApiKey: () => void;
  hasApiKey: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onReset, user, onLogout, onChangeApiKey, hasApiKey }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown]);

  const handleLogoutClick = () => {
    setShowDropdown(false);
    onLogout();
  };

  return (
    <header className="bg-sky-100/60 backdrop-blur-sm sticky top-0 z-10 border-b border-sky-200">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-center relative">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <BrainCircuitIcon className="w-8 h-8 text-sky-500" />
              <h1 className="text-3xl font-bold text-red-600 tracking-tight">
                TÓM TẮT VĂN BẢN
              </h1>
            </div>
            <h2 className="text-[16pt] font-medium text-blue-600 mt-1 max-w-2xl">
              Trợ lý AI tóm tắt nội dung văn bản bằng giọng nói - Mr_Luân - Zalo: 0987.881.443
            </h2>
          </div>
          
          <div className="absolute right-0 flex items-center gap-2 md:gap-4 h-[40px]">
            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="flex items-center gap-2 p-1 rounded-full transition-colors hover:bg-sky-200"
                  aria-haspopup="true"
                  aria-expanded={showDropdown}
                >
                  <img src={user.picture} alt="User avatar" className="w-8 h-8 rounded-full" />
                  <span className="font-medium text-sm text-slate-700 hidden md:block">{user.name}</span>
                </button>
                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-20 ring-1 ring-black ring-opacity-5">
                    <button
                      onClick={handleLogoutClick}
                      className="block w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div id="google-signin-button" className="h-[40px] w-[220px] flex items-center justify-center">
                  <span className="text-sm text-slate-500 animate-pulse">Đang tải Đăng nhập...</span>
              </div>
            )}
             {hasApiKey && (
               <button
                 onClick={onChangeApiKey}
                 className="flex items-center gap-1.5 p-2 rounded-full text-slate-500 hover:bg-sky-200 hover:text-sky-800 transition-colors duration-200"
                 aria-label="Đổi khóa API"
                 title="Đổi khóa API"
               >
                 <KeyIcon className="w-5 h-5" />
                 <span className="text-sm font-medium pr-2">Đổi khóa API</span>
               </button>
            )}
            <button
              onClick={onReset}
              className="p-2 rounded-full text-slate-500 hover:bg-sky-200 hover:text-sky-800 transition-colors duration-200"
              aria-label="Làm mới ứng dụng"
              title="Bắt đầu lại"
            >
              <RefreshIcon className="w-5 h-5" />
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};