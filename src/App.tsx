import { useEffect, useState } from 'react'
import type { JwtPayload } from '@supabase/supabase-js'
import type { Tables } from './database.types'
import { supabase } from './lib/supabaseClient'

export default function App() {
  const [claims, setClaims] = useState<JwtPayload | null>(null)
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null)

  // https://github.com/supabase/supabase/blob/master/examples/auth/quickstarts/react/src/App.jsx
  useEffect(() => {
    const loadClaims = async () => {
      const { data, error } = await supabase.auth.getClaims()
      setAuthErrorMessage(error?.message ?? null)
      setClaims(data?.claims ?? null)
    }
    loadClaims()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadClaims()
    })
    return () => subscription.unsubscribe()
  }, [])

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    setAuthErrorMessage(error?.message ?? null)
  }

  const userId = claims?.sub ?? null

  return (
    <main>
      <h1>supabase-starter</h1>
      {authErrorMessage && <p role="alert">{authErrorMessage}</p>}
      {claims ? (
        <p>
          Signed in as {claims.email} <button onClick={signOut}>Sign out</button>
        </p>
      ) : (
        <AuthForm />
      )}
      {/* https://react.dev/learn/you-might-not-need-an-effect#resetting-all-state-when-a-prop-changes */}
      <Posts key={userId ?? 'anon'} userId={userId} />
    </main>
  )
}

// Form actions: https://react.dev/reference/react-dom/components/form
function AuthForm() {
  const [message, setMessage] = useState<string | null>(null)

  function readCredentials(formData: FormData) {
    return { email: String(formData.get('email')), password: String(formData.get('password')) }
  }

  async function signIn(formData: FormData) {
    const { error } = await supabase.auth.signInWithPassword(readCredentials(formData))
    setMessage(error?.message ?? null)
  }

  async function signUp(formData: FormData) {
    const { data, error } = await supabase.auth.signUp(readCredentials(formData))
    if (error) {
      setMessage(error.message)
      return
    }
    // No session means the project requires email confirmation: https://supabase.com/docs/guides/auth/passwords
    setMessage(data.session ? null : 'Check your email to confirm your account.')
  }

  return (
    <form action={signIn}>
      <input name="email" type="email" autoComplete="email" placeholder="Email" required />
      <input name="password" type="password" autoComplete="current-password" placeholder="Password" required />
      <button>Sign in</button>
      <button formAction={signUp}>Sign up</button>
      {message && <p role="alert">{message}</p>}
    </form>
  )
}

function Posts({ userId }: { userId: string | null }) {
  const [posts, setPosts] = useState<Tables<'posts'>[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function loadPosts() {
    const { data, error } = await supabase.from('posts').select().order('created_at', { ascending: false })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setErrorMessage(null)
    setPosts(data)
  }

  useEffect(() => {
    loadPosts()
  }, [])

  async function publish(postId: number) {
    const { error } = await supabase.from('posts').update({ published: true }).eq('id', postId)
    if (error) {
      setErrorMessage(error.message)
      return
    }
    await loadPosts()
  }

  const publishedPosts = posts.filter((post) => post.published)
  const myDrafts = posts.filter((post) => !post.published && post.author_id === userId)

  return (
    <>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {userId && (
        <>
          <NewPostForm onCreated={loadPosts} />
          <h2>My drafts</h2>
          <ul>
            {myDrafts.map((post) => (
              <li key={post.id}>
                <strong>{post.title}</strong> {post.body} <button onClick={() => publish(post.id)}>Publish</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Published</h2>
      <ul>
        {publishedPosts.map((post) => (
          <li key={post.id}>
            <strong>{post.title}</strong> {post.body}
          </li>
        ))}
      </ul>
    </>
  )
}

function NewPostForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function createDraft(formData: FormData) {
    const { error } = await supabase
      .from('posts')
      .insert({ title: String(formData.get('title')), body: String(formData.get('body')) })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setErrorMessage(null)
    await onCreated()
  }

  return (
    <form action={createDraft}>
      <h2>New draft</h2>
      <input name="title" placeholder="Title" required />
      <textarea name="body" placeholder="Body" />
      <button>Save draft</button>
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </form>
  )
}
