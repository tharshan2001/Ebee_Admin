/** Overview: the truck and all its orders, north up. Chase: close to the truck, from any side. */
export type TrackingView = 'overview' | 'chase';

/** The closest the chase camera goes. */
export const MAX_ZOOM = 21.5;

/** Room the driver card takes on the left, so the truck is centred in what is left. */
export const CARD_WIDTH = 276;

/** Where each driver's truck is drawn right now, by driver id. */
export type ShownTrucks = Map<string, { lat: number; lng: number; heading: number }>;
