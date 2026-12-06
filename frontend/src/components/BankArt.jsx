// Decorative, local artwork: text and controls remain independent of the image.
const base = import.meta.env.BASE_URL;
const dimensions = { banking: [720, 480], identity: [720, 480], safety: [720, 480] };
export default function BankArt({ kind = "banking", priority = false, className = "" }) {
  const [width, height] = dimensions[kind] || dimensions.banking;
  return (
    <picture className={`bank-art ${className}`.trim()} aria-hidden="true">
      <img
        src={`${base}art/${kind}-720.webp`}
        srcSet={`${base}art/${kind}-360.webp 360w, ${base}art/${kind}-720.webp 720w`}
        sizes={priority ? "(max-width: 800px) 150px, 440px" : "(max-width: 600px) 112px, 240px"}
        width={width}
        height={height}
        alt=""
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
      />
    </picture>
  );
}
