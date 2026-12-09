import axios, {AxiosInstance} from 'axios';

export interface VisitDto {
  id: number;
  date: string;
  description: string;
  petId: number;
  petName?: string;
  ownerId?: number;
  ownerFirstName?: string;
  ownerLastName?: string;
}

export class ApiClient {
  private client: AxiosInstance;

  // Use 127.0.0.1 (not "localhost"): under Node 18+ "localhost" can resolve to IPv6 ::1
  // first and fail with a cryptic AggregateError when the backend listens on IPv4.
  constructor(baseUrl: string = process.env.API_BASE_URL || 'http://127.0.0.1:8080/api') {
    this.client = axios.create({
      baseURL: baseUrl,
      timeout: 10000,
    });
  }

  async fetchVisits(): Promise<VisitDto[]> {
    const response = await this.client.get<VisitDto[]>('/visits');
    return response.data;
  }

  /** An owner with one dog, born on `birthDate`; returns both ids. */
  async ownerWithDog(dogName: string, birthDate: string): Promise<{ownerId: number; petId: number}> {
    const owner = await this.client.post('/owners', {
      firstName: 'Kevin', lastName: 'McCallister', address: '671 Lincoln Ave', city: 'Winnetka',
      telephone: '0712345678',
    });
    const ownerId = idOf(owner.headers.location);
    const types = await this.client.get<{id: number; name: string}[]>('/pettypes');
    const dog = types.data.find(t => t.name === 'dog')!;
    const pet = await this.client.post(`/owners/${ownerId}/pets`, {name: dogName, birthDate, type: dog});
    return {ownerId, petId: idOf(pet.headers.location)};
  }

  /** The HTTP status the backend answers a visit booked straight through the API. */
  async bookVisit(ownerId: number, petId: number, date: string, description: string): Promise<number> {
    const response = await this.client.post(`/owners/${ownerId}/pets/${petId}/visits`, {date, description},
      {validateStatus: () => true});
    return response.status;
  }

  static sortedByDate<T extends {date: string}>(rows: T[]): T[] {
    return [...rows].sort((a, b) => a.date.localeCompare(b.date));
  }
}

function idOf(location: string): number {
  return Number(location.substring(location.lastIndexOf('/') + 1));
}
