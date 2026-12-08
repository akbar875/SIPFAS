export type LocationCoordinate = {
  latitude: number;
  longitude: number;
};

export type PublicLocationDraft = LocationCoordinate & {
  address: string;
  locationDetail: string;
};
