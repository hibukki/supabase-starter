import { useEffect, useState, type ReactNode } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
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

  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  });

  return (
    <main>
      <h1>supabase-starter</h1>
      {authErrorMessage && <p role="alert">{authErrorMessage}</p>}
      {claims ? (
        <>
          <p>
            Signed in as {claims.email}{" "}
            <button onClick={() => signOut.mutate()} disabled={signOut.isPending}>
              Sign out
            </button>
          </p>
          {signOut.error && <p role="alert">{signOut.error.message}</p>}
        </>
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
  const authenticate = useMutation({
    mutationFn: async ({
      mode,
      ...credentials
    }: {
      mode: "signIn" | "signUp";
      email: string;
      password: string;
    }) => {
      const { data, error } =
        mode === "signIn"
          ? await supabase.auth.signInWithPassword(credentials)
          : await supabase.auth.signUp(credentials);
      if (error) throw error;
      return { awaitingEmailConfirmation: data.session === null };
    },
  });

  return (
    <form action={() => authenticate.mutate({ mode: "signIn", email, password })}>
      <fieldset disabled={authenticate.isPending}>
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
        <button>Sign in</button>
        <button formAction={() => authenticate.mutate({ mode: "signUp", email, password })}>
          Sign up
        </button>
      </fieldset>
      {authenticate.error && <p role="alert">{authenticate.error.message}</p>}
      {authenticate.data?.awaitingEmailConfirmation && (
        <p>Check your email to confirm your account.</p>
      )}
    </form>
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
