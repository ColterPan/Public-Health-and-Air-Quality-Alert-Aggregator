import { useEffect, useState } from "react";

export type GeolocationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; coords: { latitude: number; longitude: number } }
  | { status: "denied" }
  | { status: "unsupported" }
  | { status: "error"; message: string };

// Wi-Fi-based location resolution can be slow indoors; give it a generous
// window before giving up and falling back to IP-based geolocation.
const GEOLOCATION_TIMEOUT_MS = 8000;

export function useGeolocation(): GeolocationState {
  const [state, setState] = useState<GeolocationState>({ status: "idle" });

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "unsupported" });
      return;
    }

    setState({ status: "loading" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          status: "success",
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setState({ status: "denied" });
        } else {
          setState({
            status: "error",
            message: error.message || "Could not determine your location.",
          });
        }
      },
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  }, []);

  return state;
}
