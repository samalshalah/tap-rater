export function ProductFamilyImage({ name, alt }: { name: string; alt: string }) {
  const src = (width: number) => `/product-families/${name}-w${width}.webp`;
  return <img src={src(960)} srcSet={`${src(480)} 480w, ${src(640)} 640w, ${src(960)} 960w`} sizes="(min-width: 768px) 420px, calc(100vw - 72px)" width={960} height={960} alt={alt} fetchPriority="high" />;
}
