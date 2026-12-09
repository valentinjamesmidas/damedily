/**
 * V hlavičce je originál logo-small.png. Plátno je 200×100 a značka v něm sedí
 * na 96×29, proto se prázdný okraj jen ořízne. logo.svg a logo.png leží v docs/brand
 * a jsou tatáž značka na černém plátu.
 */
export function BrandLogo() {
  return (
    <span className="relative inline-block h-9 w-[7.45rem] overflow-hidden sm:h-11 sm:w-[9.1rem]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-small.png"
        alt="DámeDíly.cz"
        width={200}
        height={100}
        className="absolute left-[-55.21%] top-[-117.24%] h-[344.83%] w-[208.33%] max-w-none"
      />
    </span>
  );
}
