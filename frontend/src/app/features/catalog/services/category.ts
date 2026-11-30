import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../../../core/config/app-config';
import type { CategoryDetailResponse, CategoryTreeResponse } from '../../../shared/models/category';

@Injectable({
  providedIn: 'root',
})
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${inject(APP_CONFIG).apiBaseUrl}/categories`;

  getCategories(): Observable<CategoryTreeResponse> {
    return this.http.get<CategoryTreeResponse>(this.apiUrl);
  }

  getCategory(slug: string): Observable<CategoryDetailResponse> {
    return this.http.get<CategoryDetailResponse>(`${this.apiUrl}/${encodeURIComponent(slug)}`);
  }
}
