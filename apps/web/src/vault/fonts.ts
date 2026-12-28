import { IM_Fell_English, Limelight, Press_Start_2P } from 'next/font/google';

export const fell = IM_Fell_English({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--fell',
  preload: false,
});
export const pixel = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--pixel',
  preload: false,
});
export const limelight = Limelight({
  weight: '400',
  subsets: ['latin'],
  variable: '--limelight',
  preload: false,
});
