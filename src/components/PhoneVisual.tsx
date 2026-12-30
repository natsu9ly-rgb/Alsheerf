'use client';

interface PhoneVisualProps {
  name: string;
  brand: string;
  colorHex: string;
  layout: 'triple-pro' | 'quad-ultra' | 'visor' | 'ring' | 'dual';
  size?: 'sm' | 'md' | 'lg';
}

/** مجسّم هاتف SVG عالي الدقة يتغيّر لونه ووحدة الكاميرا تلقائياً مع النسخة المختارة */
export function PhoneVisual({ name, brand, colorHex, layout, size = 'md' }: PhoneVisualProps) {
  const dims =
    size === 'sm'
      ? 'w-16 h-24'
      : size === 'lg'
        ? 'w-52 h-80'
        : 'w-32 h-48';

  return (
    <div className={`relative mx-auto select-none ${dims}`} aria-label={name}>
      <svg viewBox="0 0 180 320" className="w-full h-full drop-shadow-2xl">
        <defs>
          <linearGradient id={`body-${colorHex.replace('#', '')}-${layout}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={colorHex} stopOpacity="1" />
            <stop offset="55%" stopColor={colorHex} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id="glassShine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* إطار الهاتف المعدني */}
        <rect x="12" y="8" width="156" height="304" rx="30" fill="#1e293b" />
        <rect
          x="16"
          y="12"
          width="148"
          height="296"
          rx="27"
          fill={`url(#body-${colorHex.replace('#', '')}-${layout})`}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />
        {/* لمعة الزجاج الخلفي */}
        <rect x="16" y="12" width="148" height="296" rx="27" fill="url(#glassShine)" />

        {/* أزرار جانبية */}
        <rect x="168" y="88" width="3" height="38" rx="1.5" fill="#64748b" />
        <rect x="9" y="76" width="3" height="28" rx="1.5" fill="#64748b" />
        <rect x="9" y="112" width="3" height="28" rx="1.5" fill="#64748b" />

        {/* وحدة الكاميرات حسب الماركة/التصميم */}
        {layout === 'triple-pro' && (
          <g>
            <rect x="28" y="26" width="70" height="72" rx="18" fill="rgba(15,23,42,0.52)" stroke="rgba(255,255,255,0.2)" />
            <circle cx="48" cy="46" r="12" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
            <circle cx="48" cy="46" r="5" fill="#1e3a8a" />
            <circle cx="48" cy="78" r="12" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
            <circle cx="48" cy="78" r="5" fill="#1e3a8a" />
            <circle cx="78" cy="62" r="12" fill="#090d16" stroke="#94a3b8" strokeWidth="2" />
            <circle cx="78" cy="62" r="5" fill="#0f766e" />
            <circle cx="78" cy="39" r="4" fill="#fef08a" />
          </g>
        )}

        {layout === 'quad-ultra' && (
          <g>
            <circle cx="46" cy="44" r="11" fill="#090d16" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="46" cy="44" r="4.5" fill="#1d4ed8" />
            <circle cx="46" cy="74" r="11" fill="#090d16" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="46" cy="74" r="4.5" fill="#1d4ed8" />
            <circle cx="46" cy="104" r="11" fill="#090d16" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="46" cy="104" r="4.5" fill="#0f766e" />
            <circle cx="74" cy="59" r="7" fill="#090d16" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="74" cy="85" r="7" fill="#090d16" stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx="74" cy="38" r="3.5" fill="#fef08a" />
          </g>
        )}

        {layout === 'visor' && (
          <g>
            <rect x="26" y="42" width="128" height="36" rx="18" fill="#0f172a" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <circle cx="54" cy="60" r="10" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="54" cy="60" r="4" fill="#2563eb" />
            <circle cx="84" cy="60" r="10" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="84" cy="60" r="4" fill="#2563eb" />
            <circle cx="114" cy="60" r="9" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="136" cy="60" r="4" fill="#fef08a" />
          </g>
        )}

        {layout === 'ring' && (
          <g>
            <circle cx="90" cy="72" r="38" fill="#0f172a" stroke="rgba(255,255,255,0.32)" strokeWidth="2" />
            <circle cx="75" cy="59" r="10" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="75" cy="59" r="4" fill="#2563eb" />
            <circle cx="105" cy="59" r="10" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="105" cy="59" r="4" fill="#2563eb" />
            <circle cx="75" cy="86" r="10" fill="#020617" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="75" cy="86" r="4" fill="#0d9488" />
            <circle cx="105" cy="86" r="5" fill="#fef08a" />
          </g>
        )}

        {layout === 'dual' && (
          <g>
            <rect x="30" y="28" width="42" height="74" rx="20" fill="rgba(15,23,42,0.55)" stroke="rgba(255,255,255,0.22)" />
            <circle cx="51" cy="48" r="12" fill="#020617" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="51" cy="48" r="5" fill="#2563eb" />
            <circle cx="51" cy="82" r="12" fill="#020617" stroke="#cbd5e1" strokeWidth="2" />
            <circle cx="51" cy="82" r="5" fill="#2563eb" />
            <circle cx="84" cy="65" r="4" fill="#fef08a" />
          </g>
        )}

        {/* شعار الماركة في الظهر */}
        <text
          x="90"
          y="232"
          textAnchor="middle"
          fill="rgba(255,255,255,0.68)"
          fontSize="13"
          fontWeight="700"
          letterSpacing="1.5"
        >
          {brand.toUpperCase()}
        </text>
        <text x="90" y="252" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9">
          5G • OFFICIAL
        </text>
      </svg>
    </div>
  );
}
