import { Link } from 'react-router-dom';

export default function BrandLogo({
  light = true,
  compact = false,
  to = '/',
  className = '',
}) {
  const src = compact
    ? light
      ? '/voli-mark-light.png'
      : '/voli-mark-dark.png'
    : light
    ? '/voli-logo-light.png'
    : '/voli-logo-dark.png';

  const imgClass = compact
    ? 'h-6 w-6 object-contain shrink-0'
    : 'h-7 sm:h-8 w-auto object-contain shrink-0';

  const content = (
    <img
      src={src}
      alt="Voli"
      draggable={false}
      className={imgClass}
    />
  );

  const sharedClasses = `inline-flex items-center select-none ${className}`;

  if (to) {
    return (
      <Link
        to={to}
        title="Go to Voli Home"
        className={`${sharedClasses} hover:opacity-85 transition-opacity cursor-pointer`}
      >
        {content}
      </Link>
    );
  }

  return <div className={sharedClasses}>{content}</div>;
}
