import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '' }) => {
  return (
    <span
      className={`inline-flex items-center font-display font-extrabold tracking-[0.06em] text-[22px] sm:text-2xl text-black dark:text-white select-none whitespace-nowrap shrink-0 ${className}`}
      aria-label="PLANAZO"
    >
      <span>PL</span>
      <svg
        viewBox="0 0 26 24"
        className="w-[21px] h-[20px] sm:w-[23px] sm:h-[22px] mx-[1px] -mt-[1px] shrink-0"
        aria-hidden="true"
      >
        <path
          d="M13 2L2 22h5.2l5.8-11.2L18.8 22H24L13 2z"
          className="fill-black dark:fill-white"
        />
        <path
          d="M13 11.2L9.4 18.2h7.2L13 11.2z"
          className="fill-neutral-500 dark:fill-neutral-400"
        />
      </svg>
      <span>N</span>
      <svg
        viewBox="0 0 26 24"
        className="w-[21px] h-[20px] sm:w-[23px] sm:h-[22px] mx-[1px] -mt-[1px] shrink-0"
        aria-hidden="true"
      >
        <path
          d="M13 2L2 22h5.2l5.8-11.2L18.8 22H24L13 2z"
          className="fill-black dark:fill-white"
        />
        <path
          d="M9.8 16.5h6.4l1.4 3H8.4l1.4-3z"
          className="fill-black dark:fill-white"
        />
      </svg>
      <span>ZO</span>
    </span>
  );
};
