import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { Login } from './login';
import { AuthStore } from '../../../../core/state/auth.store';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let login: ReturnType<typeof vi.fn>;

  function passwordInput(): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#password')!;
  }

  function eyeButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.password-toggle',
    )!;
  }

  beforeEach(async () => {
    login = vi.fn();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: {
            login,
            loginStatus: signal('idle'),
            loginError: signal<string | null>(null),
            resetLoginStatus: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('hides the password initially', () => {
    expect(passwordInput().getAttribute('type')).toBe('password');
    expect(eyeButton().getAttribute('aria-label')).toBe('Show password');
    expect(eyeButton().getAttribute('type')).toBe('button');
  });

  it('reveals the password when the eye is clicked', () => {
    eyeButton().click();
    fixture.detectChanges();

    expect(passwordInput().getAttribute('type')).toBe('text');
    expect(eyeButton().getAttribute('aria-label')).toBe('Hide password');
  });

  it('hides the password again on a second click without changing its value', () => {
    component.loginForm.controls.password.setValue('my-secret');

    eyeButton().click();
    fixture.detectChanges();
    expect(passwordInput().getAttribute('type')).toBe('text');

    eyeButton().click();
    fixture.detectChanges();

    expect(passwordInput().getAttribute('type')).toBe('password');
    expect(passwordInput().value).toBe('my-secret');
    expect(component.loginForm.controls.password.value).toBe('my-secret');
    expect(login).not.toHaveBeenCalled();
  });

  it('does not submit the login form when the eye is clicked', () => {
    const submit = vi.spyOn(component, 'submit');
    component.loginForm.setValue({ username: 'admin', password: 'secret' });
    fixture.detectChanges();

    eyeButton().click();
    fixture.detectChanges();

    expect(submit).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });

  it('still authenticates with the unchanged password value', () => {
    component.loginForm.setValue({ username: 'admin', password: 'secret' });
    eyeButton().click();
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('form button[type="submit"]')!
      .click();

    expect(login).toHaveBeenCalledWith({ username: 'admin', password: 'secret' });
    expect(passwordInput().getAttribute('type')).toBe('text');
  });
});
