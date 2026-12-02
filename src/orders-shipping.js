// Frais de livraison selon les réglages de la boutique
export function shippingFor(settings, subtotalCents) {
  const price = parseInt(settings.shipping_price_cents || '0', 10) || 0;
  const threshold = parseInt(settings.free_shipping_threshold_cents || '', 10);
  if (Number.isFinite(threshold) && threshold > 0 && subtotalCents >= threshold) return 0;
  return price;
}
