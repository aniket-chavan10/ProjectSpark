import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { fileUrl, publicApi } from "../api/sparkApi";

export const DEFAULT_BRANDING = {
  name: "Cricket Association",
  tagline: "Official Portal",
  logo: null,
  showPoweredBy: true,
};

const BrandingContext = createContext({
  ...DEFAULT_BRANDING,
  loaded: false,
  refresh: () => Promise.resolve(),
});

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULT_BRANDING);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    return publicApi
      .homeContent()
      .then((res) => {
        if (res && res.branding) {
          setBranding({
            name: res.branding.name || DEFAULT_BRANDING.name,
            tagline: res.branding.tagline ?? DEFAULT_BRANDING.tagline,
            logo: res.branding.logo || null,
            showPoweredBy: res.branding.showPoweredBy !== false,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <BrandingContext.Provider value={{ ...branding, loaded, refresh }}>
      {children}
    </BrandingContext.Provider>
  );
}

export const useBranding = () => useContext(BrandingContext);

/** Renders the association's uploaded logo, or a tasteful gold/navy shield monogram fallback. */
export function AssociationLogo({ size = 34, className = "" }) {
  const { name, logo } = useBranding();
  const src = logo ? fileUrl(logo) : null;

  if (src) {
    return (
      <img
        src={src}
        alt={`${name} logo`}
        style={{ height: size, width: size }}
        className={`shrink-0 rounded-lg object-contain ${className}`}
      />
    );
  }

  const initials = String(name || "CA")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#d4af57]/60 bg-gradient-to-br from-[#13325b] to-[#071529] font-display font-extrabold tracking-wide text-[#f0d17a] shadow-sm ${className}`}
      aria-hidden="true"
    >
      {initials || "CA"}
    </span>
  );
}
