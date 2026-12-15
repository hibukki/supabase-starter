import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { JwtPayload } from "@supabase/supabase-js";
import type { Tables } from "./database.types";
import { supabase } from "./lib/supabaseClient";

export default function App() {
  const [posts, setPosts] = useState<Tables<"posts">[]>([]);
  const [postsReloadCount, setPostsReloadCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [claims, setClaims] = useState<JwtPayload | null>(null);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [signOutErrorMessage, setSignOutErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false; // drop stale responses, per https://react.dev/learn/synchronizing-with-effects#fetching-data
    supabase
      .from("posts")
      .select()
      .eq("published", true)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (ignore) return;
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        setErrorMessage(null);
        setPosts(data);
      });
    return () => {
      ignore = true;
    };
  }, [postsReloadCount]);

  function reloadPublishedPosts() {
    setPostsReloadCount((count) => count + 1);
  }

  // matches Supabase's React auth example: https://github.com/supabase/supabase/blob/ea17efb5890ea6496505a9ed57cf774b2f51032d/examples/auth/quickstarts/react/src/App.jsx
  useEffect(() => {
    const loadClaims = async () => {
      const { data, error } = await supabase.auth.getClaims();
      setAuthErrorMessage(error?.message ?? null);
      setClaims(data?.claims ?? null);
    };
    loadClaims();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadClaims();
    });
    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    setSignOutErrorMessage(error?.message ?? null);
  }

  return (
    <main>
      <h1>supabase-starter</h1>
      {authErrorMessage && <p role="alert">{authErrorMessage}</p>}
      {signOutErrorMessage && <p role="alert">{signOutErrorMessage}</p>}
      {claims ? (
        <p>
          Signed in as {claims.email} <button onClick={signOut}>Sign out</button>
        </p>
      ) : (
        <AuthForm />
      )}
      {claims && (
        <MyDrafts key={claims.sub} userId={claims.sub} onPublished={reloadPublishedPosts} />
      )}
      <h2>Published</h2>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <strong>{post.title}</strong> {post.body}
          </li>
        ))}
      </ul>
    </main>
  );
}

function AuthForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setMessage(error?.message ?? null);
  }

  async function signUp() {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage(data.session ? null : "Check your email to confirm your account.");
  }

  return (
    <form action={signIn}>
      <input
        type="email"
        autoComplete="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        type="password"
        autoComplete="current-password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <AuthButtons signUp={signUp} />
      {message && <p role="alert">{message}</p>}
    </form>
  );
}

function AuthButtons({ signUp }: { signUp: () => Promise<void> }) {
  const { pending } = useFormStatus();
  return (
    <>
      <button disabled={pending}>Sign in</button>
      <button formAction={signUp} disabled={pending}>
        Sign up
      </button>
    </>
  );
}

function MyDrafts({ userId, onPublished }: { userId: string; onPublished: () => void }) {
  const [drafts, setDrafts] = useState<Tables<"posts">[]>([]);
  const [draftsReloadCount, setDraftsReloadCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false; // drop stale responses, per https://react.dev/learn/synchronizing-with-effects#fetching-data
    supabase
      .from("posts")
      .select()
      .eq("author_id", userId)
      .eq("published", false)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (ignore) return;
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        setErrorMessage(null);
        setDrafts(data);
      });
    return () => {
      ignore = true;
    };
  }, [userId, draftsReloadCount]);

  function reloadMyDrafts() {
    setDraftsReloadCount((count) => count + 1);
  }

  async function publish(postId: number) {
    const { error } = await supabase
      .from("posts")
      .update({ published: true })
      .eq("id", postId)
      .select()
      .single();
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    reloadMyDrafts();
    onPublished();
  }

  return (
    <>
      <NewDraftForm onCreated={reloadMyDrafts} />
      <h2>My drafts</h2>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <ul>
        {drafts.map((draft) => (
          <li key={draft.id}>
            <form action={() => publish(draft.id)}>
              <strong>{draft.title}</strong> {draft.body} <PendingButton>Publish</PendingButton>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}

function NewDraftForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function createDraft() {
    const { error } = await supabase.from("posts").insert({ title, body });
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    setErrorMessage(null);
    setTitle("");
    setBody("");
    onCreated();
  }

  return (
    <form action={createDraft}>
      <h2>New draft</h2>
      <input
        placeholder="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
      />
      <textarea placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} />
      <PendingButton>Save draft</PendingButton>
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </form>
  );
}

function PendingButton({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{children}</button>;
}
