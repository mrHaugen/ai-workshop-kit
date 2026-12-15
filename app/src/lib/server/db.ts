import postgres from 'postgres';
import { DATABASE_URL } from '$app/env/private';

// The server's own database connection. RLS does not limit it, so every query
// here decides for itself what it may read.
export const sql = postgres(DATABASE_URL);
