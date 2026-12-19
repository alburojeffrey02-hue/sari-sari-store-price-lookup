import React from 'react';
export const colors = {
  surface: 'white',
  fill: '#006B59',
  warning: '#AD351C',
  ink: '#122F2D',
  muted: '#536966',
  primary: '#006B59',
  dark: '#083E38',
  mint: '#DEF5EC',
  paper: '#F4F7F5',
  border: '#DDE8E3',
  gold: '#FFD276',
};

export const categoryColors = {
  Food: '#8B4B17',
  Snacks: '#A33759',
  Beverages: '#115C99',
  'Canned Goods': '#69519A',
  'Condiments & Cooking': '#8D421D',
  'Personal Care': '#8D3486',
  Household: '#006B59',
  Liquor: '#75443B',
};

export const night = {
  ...colors,
  night: true,
  surface: '#19332F',
  paper: '#0E211E',
  border: '#34534C',
  ink: '#F1FBF6',
  muted: '#B0C7C1',
  primary: '#7DE4C4',
  mint: '#21493F',
  warning: '#FFAC99',
};
export const Palette = React.createContext(colors);
