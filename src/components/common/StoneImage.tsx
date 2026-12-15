import React, { useMemo, useState } from 'react';
import { GraniteProduct } from '../../types/granite';
import { getStoneTextureDataUrl } from '../../utils/stoneTexture';

interface StoneImageProps {
  product: GraniteProduct;
  className?: string;
  alt?: string;
}

export const StoneImage: React.FC<StoneImageProps> = ({ product, className = '', alt }) => {
  const [failed, setFailed] = useState(false);

  const proceduralUrl = useMemo(() => {
    return getStoneTextureDataUrl(product, 360);
  }, [product]);

  const src = !failed && product.imageUrl ? product.imageUrl : proceduralUrl;

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-stone-200 to-stone-300 text-stone-700 ${className}`}
        style={{ backgroundColor: product.procedural.baseColor }}
      >
        <span className="text-xs font-medium px-3 text-center">{product.name}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || `${product.name} ${product.finish} granite slab`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
