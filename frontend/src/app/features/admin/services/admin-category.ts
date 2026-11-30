import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { APP_CONFIG } from '../../../core/config/app-config';
import type {
  AdminCategory,
  AdminCategoryListResponse,
  CategoryAliasConflict,
  CategoryAliasConflictListResponse,
} from '../../../shared/models/category';

export interface CategoryWritePayload {
  name: string;
  parentId?: string | null;
  iconKey?: string;
  legacyCategoryValues?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class AdminCategoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${inject(APP_CONFIG).apiBaseUrl}/admin/categories`;

  getCategories(): Observable<AdminCategoryListResponse> {
    return this.http.get<AdminCategoryListResponse>(this.apiUrl, {
      withCredentials: true,
    });
  }

  createCategory(payload: CategoryWritePayload): Observable<{ category: AdminCategory }> {
    return this.http.post<{ category: AdminCategory }>(this.apiUrl, payload, {
      withCredentials: true,
    });
  }

  updateCategory(
    id: string,
    payload: CategoryWritePayload,
  ): Observable<{ category: AdminCategory }> {
    return this.http.patch<{ category: AdminCategory }>(`${this.apiUrl}/${id}`, payload, {
      withCredentials: true,
    });
  }

  reorderCategories(firstId: string, order: string[]): Observable<unknown> {
    return this.http.patch(
      `${this.apiUrl}/${firstId}/reorder`,
      { order },
      { withCredentials: true },
    );
  }

  setStatus(id: string, isActive: boolean): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}/${id}/status`, { isActive }, { withCredentials: true });
  }

  archiveCategory(id: string): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}/${id}/archive`, {}, { withCredentials: true });
  }

  restoreCategory(id: string): Observable<unknown> {
    return this.http.patch(`${this.apiUrl}/${id}/restore`, {}, { withCredentials: true });
  }

  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, {
      withCredentials: true,
    });
  }

  uploadImage(
    id: string,
    file: File,
  ): Observable<{ category: { id: string; image: { url: string } } }> {
    const formData = new FormData();
    formData.append('image', file, file.name);

    return this.http.post<{ category: { id: string; image: { url: string } } }>(
      `${this.apiUrl}/${id}/image`,
      formData,
      { withCredentials: true },
    );
  }

  removeImage(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/image`, {
      withCredentials: true,
    });
  }

  getConflicts(status = 'pending'): Observable<CategoryAliasConflictListResponse> {
    const params = new HttpParams().set('status', status);

    return this.http.get<CategoryAliasConflictListResponse>(`${this.apiUrl}/conflicts`, {
      params,
      withCredentials: true,
    });
  }

  resolveConflict(
    conflictId: string,
    categoryId: string,
  ): Observable<{ conflict: CategoryAliasConflict }> {
    return this.http.patch<{ conflict: CategoryAliasConflict }>(
      `${this.apiUrl}/conflicts/${conflictId}/resolve`,
      { categoryId },
      { withCredentials: true },
    );
  }

  dismissConflict(conflictId: string): Observable<{ conflict: CategoryAliasConflict }> {
    return this.http.patch<{ conflict: CategoryAliasConflict }>(
      `${this.apiUrl}/conflicts/${conflictId}/dismiss`,
      {},
      { withCredentials: true },
    );
  }
}
