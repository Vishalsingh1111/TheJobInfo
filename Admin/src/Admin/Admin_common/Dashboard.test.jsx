import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';

jest.mock('axios', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        interceptors: {
            request: { use: jest.fn(() => 0), eject: jest.fn() },
            response: { use: jest.fn(() => 0), eject: jest.fn() },
        },
    },
}));

jest.mock('../TechBlogs/TechBlogForm', () => () => null);
jest.mock('./Showcontactmsg', () => () => null);
jest.mock('../Admin_authentications/AdminLogout', () => () => null);

import axios from 'axios';

function dashboardResponse(url) {
    if (url.endsWith('/admin/users')) return { total: 0 };
    if (url.endsWith('/api/admin/support')) return { stats: { activeSupporters: 0 } };
    if (url.endsWith('/admin/visitors')) return { dailyVisitors: [] };
    return [];
}

beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.body.classList.remove('dark');
    axios.get.mockImplementation((url) => Promise.resolve({ data: dashboardResponse(url) }));
});

afterEach(() => {
    document.documentElement.classList.remove('dark');
    document.body.classList.remove('dark');
});

test('dashboard theme toggle applies and removes the app-wide dark theme', async () => {
    localStorage.setItem('admin-theme', 'light');
    const { container } = render(
        <MemoryRouter>
            <Dashboard />
        </MemoryRouter>
    );

    expect(await screen.findByText('Dashboard overview')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    await waitFor(() => {
        expect(container.firstChild).toHaveClass('dark');
        expect(document.documentElement).toHaveClass('dark');
        expect(document.body).toHaveClass('dark');
    });
    expect(localStorage.getItem('admin-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    await waitFor(() => {
        expect(container.firstChild).not.toHaveClass('dark');
        expect(document.documentElement).not.toHaveClass('dark');
        expect(document.body).not.toHaveClass('dark');
    });
    expect(localStorage.getItem('admin-theme')).toBe('light');
});

test('dashboard shows todays visitor count and recent daily totals', async () => {
    const today = new Date().toISOString().slice(0, 10);
    axios.get.mockImplementation((url) => Promise.resolve({
        data: url.endsWith('/admin/visitors')
            ? { dailyVisitors: [{ date: today, count: 12 }, { date: '2026-11-05', count: 8 }] }
            : dashboardResponse(url),
    }));

    render(
        <MemoryRouter>
            <Dashboard />
        </MemoryRouter>
    );

    expect(await screen.findAllByText('12')).toHaveLength(2);
    expect(screen.getByText('Daily Visitors')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
});

test('dashboard shows the number of active Supporter subscriptions', async () => {
    axios.get.mockImplementation((url) => Promise.resolve({
        data: url.endsWith('/api/admin/support')
            ? { stats: { activeSupporters: 7 } }
            : url.endsWith('/admin/users')
                ? { total: 10 }
                : dashboardResponse(url),
    }));

    render(
        <MemoryRouter>
            <Dashboard />
        </MemoryRouter>
    );

    expect(await screen.findByText('Active Subscriptions')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
});

test('dashboard summarizes learning resources and pending review work', async () => {
    axios.get.mockImplementation((url) => Promise.resolve({
        data: url.endsWith('/cheat-sheets')
            ? [{ status: 'published', reviewStatus: 'approved' }, { status: 'draft', reviewStatus: 'pending' }]
            : url.endsWith('/roadmaps')
                ? [{ status: 'scheduled', reviewStatus: 'approved' }]
                : dashboardResponse(url),
    }));

    render(
        <MemoryRouter>
            <Dashboard />
        </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Cheat sheets' })).toBeInTheDocument();
    expect(screen.getByText('2 total resources')).toBeInTheDocument();
    expect(screen.getByText('1 total resources')).toBeInTheDocument();
    expect(screen.getAllByText('Needs review')).toHaveLength(2);
    expect(screen.getAllByText('Scheduled')).toHaveLength(2);
});

test('dashboard does not show Blog management in the Admin navigation', async () => {
    render(
        <MemoryRouter>
            <Dashboard />
        </MemoryRouter>
    );

    expect(await screen.findByText('Dashboard overview')).toBeInTheDocument();
    expect(screen.queryByText('Blogs')).not.toBeInTheDocument();
    expect(screen.queryByText('Manage Blogs')).not.toBeInTheDocument();
});
