import { useEffect, useState, type ReactNode } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useFormStatus } from "react-dom";
import type { JwtPayload } from "@supabase/supabase-js";
import type { Tables, TablesInsert } from "./database.types";
import { supabase } from "./lib/supabaseClient";

// query key factory per https://tanstack.com/query/v5/docs/framework/react/guides/query-options
const postsQueries = {
  all: ["posts"] as const,
  published: () =>
    queryOptions({
      queryKey: [...postsQueries.all, "published"],
      queryFn: async () => {
        const { data } = await supabase
          .from("posts")
          .select()
          .eq("published", true)
          .order("created_at", { ascending: false })
          .throwOnError();
        return data;
      },
    }),
  drafts: (userId: string) =>
    queryOptions({
      queryKey: [...postsQueries.all, "drafts", userId],
      queryFn: async () => {
        const { data } = await supabase
          .from("posts")
          .select()
          .eq("author_id", userId)
          .eq("published", false)
          .order("created_at", { ascending: false })
          .throwOnError();
        return data;
      },
    }),
};

export default function App() {
  const publishedPosts = useQuery(postsQueries.published());
  const [claims, setClaims] = useState<JwtPayload | null>(null);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [signOutErrorMessage, setSignOutErrorMessage] = useState<string | null>(null);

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
      {claims && <MyDrafts key={claims.sub} userId={claims.sub} />}
      <h2>Published</h2>
      <QueryResult query={publishedPosts}>
        {(posts) => (
          <ul>
            {posts.map((post) => (
              <li key={post.id}>
                <strong>{post.title}</strong> {post.body}
              </li>
            ))}
          </ul>
        )}
      </QueryResult>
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

function MyDrafts({ userId }: { userId: string }) {
  const drafts = useQuery(postsQueries.drafts(userId));

  return (
    <>
      <NewDraftForm />
      <h2>My drafts</h2>
      <QueryResult query={drafts}>
        {(drafts) => (
          <ul>
            {drafts.map((draft) => (
              <DraftItem key={draft.id} draft={draft} />
            ))}
          </ul>
        )}
      </QueryResult>
    </>
  );
}

function DraftItem({ draft }: { draft: Tables<"posts"> }) {
  const queryClient = useQueryClient();
  const publish = useMutation({
    mutationFn: async () => {
      await supabase
        .from("posts")
        .update({ published: true })
        .eq("id", draft.id)
        .select()
        .single()
        .throwOnError();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: postsQueries.all });
    },
  });

  return (
    <li>
      <strong>{draft.title}</strong> {draft.body}{" "}
      <button onClick={() => publish.mutate()} disabled={publish.isPending}>
        Publish
      </button>
      {publish.error && <p role="alert">{publish.error.message}</p>}
    </li>
  );
}

function NewDraftForm() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const createDraft = useMutation({
    mutationFn: async (draft: Pick<TablesInsert<"posts">, "title" | "body">) => {
      await supabase.from("posts").insert(draft).throwOnError();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: postsQueries.all });
      setTitle("");
      setBody("");
    },
  });

  return (
    <form action={() => createDraft.mutate({ title, body })}>
      <h2>New draft</h2>
      <fieldset disabled={createDraft.isPending}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <textarea placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} />
        <button>Save draft</button>
      </fieldset>
      {createDraft.error && <p role="alert">{createDraft.error.message}</p>}
    </form>
  );
}

function QueryResult<TData>({
  query,
  children,
}: {
  query: UseQueryResult<TData>;
  children: (data: TData) => ReactNode;
}) {
  if (query.isPending) return <p>Loading…</p>;
  return (
    <>
      {query.error && <p role="alert">{query.error.message}</p>}
      {query.data !== undefined && children(query.data)}
    </>
  );
}
