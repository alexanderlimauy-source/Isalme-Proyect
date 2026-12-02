let loaderPromise;

export async function cargarGooglePlaces() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('places');
  if (!loaderPromise) {
    loaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = true;
      script.defer = true;
      script.dataset.googleMaps = 'places';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error('No se pudo cargar Google Maps'));
      document.head.appendChild(script);
    });
  }
  await loaderPromise;
  return window.google?.maps?.importLibrary ? window.google.maps.importLibrary('places') : null;
}

export async function cargarGoogleMaps() {
  const cargado = await cargarGooglePlaces();
  if (!cargado || !window.google?.maps?.importLibrary) return null;
  const [maps, marker] = await Promise.all([
    window.google.maps.importLibrary('maps'),
    window.google.maps.importLibrary('marker')
  ]);
  return { ...maps, ...marker };
}
