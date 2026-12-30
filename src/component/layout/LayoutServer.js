import LayoutClient from "./LayoutClient";
import { cookies } from "next/headers";
import { verifySession } from "@/lib/session-token";

// Runs on the server for every page request, so keep it cheap.
// (It used to also Cryptr-encrypt the session: 100,000 synchronous PBKDF2
// rounds per request that blocked the whole Node server, for a value that
// LayoutClient never used.)
export default function LayoutServer({ children }) {
    let session = null;

    const cookieStore = cookies();
    const token = cookieStore.get('token')?.value;

    if (token) {
        try {
            session = verifySession(token);
        } catch (error) {
            console.error("Invalid token:", error);
        }
    }

    return (
        <LayoutClient
            session={session}
            children={children}
        />
    );
}
