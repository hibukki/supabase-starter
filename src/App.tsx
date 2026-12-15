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

const profileQueries = {
  all: ["profiles"] as const,
  detail: (userId: string) =>
    queryOptions({
      queryKey: [...profileQueries.all, userId],
      queryFn: async () => {
        const { data } = await supabase
          .from("profiles")
          .select()
          .eq("id", userId)
          .single()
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
          <AvatarEditor key={claims.sub} userId={claims.sub} />
          <DeleteAccountButton />
        </>
      ) : (
        <AuthForms />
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

function DeleteAccountButton() {
  const queryClient = useQueryClient();
  const deleteAccount = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke("delete-account");
      if (error) throw error;
      // Why local: deleting the user already removed its sessions, per https://supabase.com/docs/guides/auth/managing-user-data#removing-account-access
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: postsQueries.all });
    },
  });

  return (
    <>
      <p>
        <button
          onClick={() => {
            if (confirm("Delete your account and all your posts?")) deleteAccount.mutate();
          }}
          disabled={deleteAccount.isPending}
        >
          Delete account
        </button>
      </p>
      {deleteAccount.error && <p role="alert">{deleteAccount.error.message}</p>}
    </>
  );
}

// Why separate sign-in/sign-up forms: https://www.chromium.org/developers/design-documents/create-amazing-password-forms/
function AuthForms() {
  const [view, setView] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");

  return view === "signIn" ? (
    <>
      <SignInForm email={email} onEmailChange={setEmail} />
      <p>
        New here?{" "}
        <button type="button" onClick={() => setView("signUp")}>
          Create account
        </button>
      </p>
    </>
  ) : (
    <>
      <SignUpForm email={email} onEmailChange={setEmail} />
      <p>
        Have an account?{" "}
        <button type="button" onClick={() => setView("signIn")}>
          Sign in
        </button>
      </p>
    </>
  );
}

function SignInForm({
  email,
  onEmailChange,
}: {
  email: string;
  onEmailChange: (email: string) => void;
}) {
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;
    },
  });

  return (
    <form action={() => signIn.mutate({ email, password })}>
      <h2>Sign in</h2>
      <fieldset disabled={signIn.isPending}>
        <label>
          Email{" "}
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button>Sign in</button>
      </fieldset>
      {signIn.error && <p role="alert">{signIn.error.message}</p>}
    </form>
  );
}

function SignUpForm({
  email,
  onEmailChange,
}: {
  email: string;
  onEmailChange: (email: string) => void;
}) {
  const [password, setPassword] = useState("");
  const signUp = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const { data, error } = await supabase.auth.signUp(credentials);
      if (error) throw error;
      return { awaitingEmailConfirmation: data.session === null };
    },
  });

  return (
    <form action={() => signUp.mutate({ email, password })}>
      <h2>Create account</h2>
      <fieldset disabled={signUp.isPending}>
        <label>
          Email{" "}
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button>Create account</button>
      </fieldset>
      {signUp.error && <p role="alert">{signUp.error.message}</p>}
      {signUp.data?.awaitingEmailConfirmation && <p>Check your email to confirm your account.</p>}
    </form>
  );
}

function AvatarEditor({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const profile = useQuery(profileQueries.detail(userId));
  const avatars = supabase.storage.from("avatars");
  const changeAvatar = useMutation({
    mutationFn: async ({ file, previousPath }: { file: File; previousPath: string | null }) => {
      const { data: uploaded, error: uploadError } = await avatars.upload(
        `${userId}/${crypto.randomUUID()}`,
        file,
      );
      if (uploadError) throw uploadError;
      await supabase
        .from("profiles")
        .update({ avatar_path: uploaded.path })
        .eq("id", userId)
        .select()
        .single()
        .throwOnError();
      if (previousPath) {
        const { data: removed, error: removeError } = await avatars.remove([previousPath]);
        if (removeError) throw removeError;
        if (removed.length !== 1) {
          throw new Error(`Expected to remove ${previousPath}, removed ${removed.length} objects`);
        }
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: profileQueries.detail(userId).queryKey });
    },
  });

  return (
    <QueryResult query={profile}>
      {(profile) => (
        <p>
          {profile.avatar_path && (
            <img
              src={avatars.getPublicUrl(profile.avatar_path).data.publicUrl}
              alt="Your avatar"
              width={64}
              height={64}
            />
          )}
          <label>
            Avatar{" "}
            <input
              type="file"
              accept="image/*"
              disabled={changeAvatar.isPending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) changeAvatar.mutate({ file, previousPath: profile.avatar_path });
              }}
            />
          </label>
          {changeAvatar.error && <span role="alert">{changeAvatar.error.message}</span>}
        </p>
      )}
    </QueryResult>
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
