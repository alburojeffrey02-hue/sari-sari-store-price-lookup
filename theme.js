import React from 'react';
export const colors = {
  surface: '#FFFFFF',
  paper: '#F2F4F7',
  border: '#DDE4EF',
  ink: '#111827',
  muted: '#526175',
  primary: '#075EBE',
  fill: '#0068D7',
  accent: '#0084FF',
  tint: '#E8F2FF',
  dark: '#084C9F',
  warning: '#BF2434',
  danger: '#C22535',
  confirm: '#14783E',
  success: '#11703A',
};
export const night = {
  ...colors,
  night: true,
  surface: '#182438',
  paper: '#0D1625',
  border: '#32435C',
  ink: '#F5F8FE',
  muted: '#B5C4D9',
  primary: '#8BC5FF',
  tint: '#213C61',
  warning: '#FF9CA7',
  success: '#75E7A2',
};
export const Palette = React.createContext(colors);
