import { createContext, useContext } from 'react';
import { Text, type TextProps } from 'react-native';
export const CarFontContext = createContext(false);
export function CarText({ style, ...props }: TextProps) {
  const loaded = useContext(CarFontContext);
  return <Text {...props} style={[style, loaded && { fontFamily: 'BarlowCondensedBold', fontWeight: 'normal' }]} />;
}
