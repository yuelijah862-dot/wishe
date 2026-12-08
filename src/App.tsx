import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Heart, Plus, LogOut, ShoppingBag, Users, Sparkles, LockKeyhole, ExternalLink, Flag, UserPlus } from "lucide-react";
import { isConfigured, supabase } from "./lib/supabase";

type Profile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; is_private: boolean };
type Wishlist = { id: string; owner_id: string; title: string; description: string | null; visibility: "public" | "private" | "followers" };
type Product = { id: string; wishlist_id: string; owner_id: string; title: string; retailer: string | null; price: number | null; image_url: string | null; product_url: string; affiliate_url: string | null; affiliate_network: string | null; is_affiliate: boolean; created_at: string; wishlists?: { title: string } };

const networkOptions = ["None / regular product link", "Amazon Associates", "Awin", "CJ Affiliate", "Rakuten Advertising", "impact.com", "Direct retailer program", "Other approved program"];

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [tab, setTab] = useState<"feed" | "my" | "people">("feed");
  const [products, setProducts] = useState<Product[]>([]);
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [showProduct, setShowProduct] = useState(false);
  const [showWishlist, setShowWishlist] = useState(false);
  const [newListTitle, setNewListTitle] = useState("My Wishlist");
  const [newListDescription, setNewListDescription] = useState("");
  const [newListVisibility, setNewListVisibility] = useState("public");
  const [selectedList, setSelectedList] = useState("");
  const [productTitle, setProductTitle] = useState("");
  const [retailer, setRetailer] = useState("");
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [network, setNetwork] = useState(networkOptions[0]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string,string>>({});
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [reportTarget, setReportTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session?.user?.id) loadAccount(); else { setProfile(null); setWishlists([]); } }, [session?.user?.id]);
  useEffect(() => { if (session?.user?.id) loadFeed(); }, [tab, session?.user?.id]);

  async function loadAccount() {
    if (!supabase || !session) return;
    const uid = session.user.id;
    const [{ data: p }, { data: lists }, { data: follows }, { data: likes }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("wishlists").select("*").eq("owner_id", uid).order("created_at", { ascending: false }),
      supabase.from("follows").select("following_id").eq("follower_id", uid),
      supabase.from("likes").select("product_id").eq("user_id", uid)
    ]);
    setProfile(p as Profile | null);
    setWishlists((lists || []) as Wishlist[]);
    setFollowing((follows || []).map((x:any) => x.following_id));
    setLiked((likes || []).map((x:any) => x.product_id));
    if (lists?.length && !selectedList) setSelectedList(lists[0].id);
    await loadFeed();
  }

  async function loadFeed() {
    if (!supabase || !session) return;
    let q = supabase.from("products").select("*, wishlists(title)").order("created_at", { ascending: false }).limit(60);
    if (tab === "my") q = q.eq("owner_id", session.user.id);
    const { data, error } = await q;
    if (error) setNotice(error.message);
    else setProducts((data || []) as Product[]);
    const { data: profiles } = await supabase.from("profiles").select("id, username, display_name, avatar_url, is_private").neq("id", session.user.id).limit(30);
    setPeople((profiles || []) as Profile[]);
    const { data: allComments } = await supabase.from("comments").select("id, product_id, body, created_at, profiles(username, display_name)").order("created_at", { ascending: true }).limit(150);
    const grouped: Record<string,any[]> = {};
    (allComments || []).forEach((c:any) => { (grouped[c.product_id] ||= []).push(c); });
    setComments(grouped);
  }

  async function signIn(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const action = authMode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { username } } })
      : await supabase.auth.signInWithPassword({ email, password });
    if (action.error) setNotice(action.error.message);
    else if (authMode === "signup") setNotice("Check your email to confirm your account, then sign in.");
  }

  async function signOut() { await supabase?.auth.signOut(); setSession(null); }

  async function createWishlist(e: FormEvent) {
    e.preventDefault(); if (!supabase || !session) return;
    const { data, error } = await supabase.from("wishlists").insert({ owner_id: session.user.id, title: newListTitle, description: newListDescription, visibility: newListVisibility }).select().single();
    if (error) setNotice(error.message);
    else { setWishlists([data as Wishlist, ...wishlists]); setSelectedList(data.id); setShowWishlist(false); setNewListTitle("My Wishlist"); setNewListDescription(""); }
  }

  async function addProduct(e: FormEvent) {
    e.preventDefault(); if (!supabase || !session) return;
    if (!selectedList) { setNotice("Create a wishlist first."); return; }
    if (!/^https:\/\//i.test(productUrl)) { setNotice("Please enter a valid HTTPS product URL."); return; }
    const isAffiliate = network !== networkOptions[0];
    if (isAffiliate && !/^https:\/\//i.test(affiliateUrl)) { setNotice("Paste the approved tracked affiliate URL from your network."); return; }
    const { error } = await supabase.from("products").insert({
      wishlist_id: selectedList, owner_id: session.user.id, title: productTitle, retailer, price: price ? Number(price) : null,
      image_url: imageUrl || null, product_url: productUrl, affiliate_url: isAffiliate ? affiliateUrl : null,
      affiliate_network: isAffiliate ? network : null, is_affiliate: isAffiliate
    });
    if (error) setNotice(error.message);
    else { setShowProduct(false); setProductTitle(""); setRetailer(""); setPrice(""); setImageUrl(""); setProductUrl(""); setAffiliateUrl(""); setNetwork(networkOptions[0]); await loadFeed(); }
  }

  async function toggleLike(productId: string) {
    if (!supabase || !session) return;
    if (liked.includes(productId)) {
      const { error } = await supabase.from("likes").delete().eq("product_id", productId).eq("user_id", session.user.id);
      if (!error) setLiked(liked.filter(x => x !== productId));
    } else {
      const { error } = await supabase.from("likes").insert({ product_id: productId, user_id: session.user.id });
      if (!error) setLiked([...liked, productId]);
    }
  }

  async function toggleFollow(personId: string) {
    if (!supabase || !session) return;
    if (following.includes(personId)) {
      const { error } = await supabase.from("follows").delete().eq("follower_id", session.user.id).eq("following_id", personId);
      if (!error) setFollowing(following.filter(x => x !== personId));
    } else {
      const { error } = await supabase.from("follows").insert({ follower_id: session.user.id, following_id: personId });
      if (!error) setFollowing([...following, personId]);
    }
  }

  async function addComment(productId: string) {
    if (!supabase || !session) return;
    const body = (commentDrafts[productId] || "").trim();
    if (!body) return;
    if (body.length > 500) { setNotice("Comments must be 500 characters or less."); return; }
    const { error } = await supabase.from("comments").insert({ product_id: productId, user_id: session.user.id, body });
    if (error) setNotice(error.message);
    else { setCommentDrafts({ ...commentDrafts, [productId]: "" }); await loadFeed(); }
  }

  async function reportProduct(productId: string) {
    if (!supabase || !session) return;
    const reason = prompt("Briefly describe the issue (spam, harassment, unsafe content, or other):");
    if (!reason) return;
    const { error } = await supabase.from("reports").insert({ reporter_id: session.user.id, target_type: "product", target_id: productId, reason: reason.slice(0,500) });
    setNotice(error ? error.message : "Report submitted for review.");
    setReportTarget(null);
  }

  const myUsername = profile?.username || session?.user?.user_metadata?.username || "member";
  const greeting = useMemo(() => profile?.display_name || myUsername, [profile, myUsername]);

  if (!isConfigured) return <SetupScreen />;
  if (!session) return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">WISHÉ</div><p className="eyebrow">YOUR WORLD, WISHLISTED</p><h1>{authMode === "signup" ? "Create your space." : "Welcome back."}</h1><p className="muted">A considered place for everything you love.</p><form onSubmit={signIn} className="stack">
    {authMode === "signup" && <label>Username<input required value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={24} placeholder="yourusername" /></label>}
    <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" /></label>
    <label>Password<input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" /></label>
    <button className="primary">{authMode === "signup" ? "Create account" : "Sign in"}</button></form>
    <button className="text-button" onClick={()=>setAuthMode(authMode === "signup" ? "signin" : "signup")}>{authMode === "signup" ? "Already have an account? Sign in" : "New to WISHÉ? Create an account"}</button>
    <p className="tiny muted">By continuing, you agree to use WISHÉ respectfully. Public content can be seen by other members.</p>{notice && <p className="notice">{notice}</p>}</section></main>;

  return <div className="app-shell">
    <header className="topbar"><a className="brand-mark" href="#">WISHÉ</a><span className="tagline">YOUR WORLD, WISHLISTED.</span><div className="top-actions"><span className="welcome">Hi, {greeting}</span><button className="icon-btn" title="Sign out" onClick={signOut}><LogOut size={17}/></button></div></header>
    <div className="layout"><aside className="sidebar"><div className="profile-mini"><div className="avatar">{greeting.slice(0,1).toUpperCase()}</div><div><b>{greeting}</b><small>@{myUsername}</small></div></div>
      <button className={tab==="feed"?"nav active":"nav"} onClick={()=>setTab("feed")}><Sparkles size={17}/> Discover</button>
      <button className={tab==="my"?"nav active":"nav"} onClick={()=>setTab("my")}><ShoppingBag size={17}/> My wishlists</button>
      <button className={tab==="people"?"nav active":"nav"} onClick={()=>setTab("people")}><Users size={17}/> People</button>
      <div className="side-note"><LockKeyhole size={15}/><span>Choose public or private for each wishlist.</span></div>
      <button className="outline full" onClick={()=>setShowWishlist(true)}><Plus size={16}/> New wishlist</button>
    </aside>
    <main className="content">
      <div className="page-heading"><div><p className="eyebrow">THE WISHÉ EDIT</p><h1>{tab==="feed"?"Discover":tab==="my"?"Your collections":"Find your people"}</h1><p className="muted">{tab==="feed"?"Fresh finds from the community.":tab==="my"?"Everything you’ve been saving.":"Follow members and discover their style."}</p></div>
      {tab!=="people" && <button className="primary compact" onClick={()=>setShowProduct(true)}><Plus size={16}/> Add a find</button>}</div>
      {notice && <div className="notice-bar" onClick={()=>setNotice("")}>{notice} <span>×</span></div>}
      {tab==="people" ? <section className="people-grid">{people.map(p=><article className="person-card" key={p.id}><div className="avatar">{(p.display_name||p.username||"W").slice(0,1).toUpperCase()}</div><b>{p.display_name||p.username||"WISHÉ member"}</b><small>@{p.username||"member"}</small><button className="outline" onClick={()=>toggleFollow(p.id)}><UserPlus size={15}/>{following.includes(p.id)?"Following":"Follow"}</button></article>)}</section> :
      <><div className="list-strip">{wishlists.map(w=><button key={w.id} className={selectedList===w.id?"list-chip selected":"list-chip"} onClick={()=>{setSelectedList(w.id);setTab("my");}}>{w.title}<small>{w.visibility}</small></button>)}</div>
      <section className="product-grid">{products.map(p=><article className="product-card" key={p.id}>
        <div className="product-image">{p.image_url?<img src={p.image_url} alt={p.title} loading="lazy"/>:<div className="image-placeholder"><ShoppingBag size={28}/><span>WISHÉ FIND</span></div>}
          {p.is_affiliate && <span className="affiliate-tag">Affiliate</span>}</div>
        <div className="product-info"><p className="eyebrow">{p.retailer||"CURATED FIND"} · {(p.wishlists as any)?.title||"WISHLIST"}</p><h3>{p.title}</h3><div className="product-meta"><b>{p.price==null?"":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(p.price)}</b><span>{p.affiliate_network||"Community pick"}</span></div>
          <div className="card-actions"><button className={liked.includes(p.id)?"like liked":"like"} onClick={()=>toggleLike(p.id)}><Heart size={16} fill={liked.includes(p.id)?"currentColor":"none"}/> Like</button>
            <a className="shop-link" href={p.is_affiliate ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/affiliate-redirect?product=${p.id}` : p.product_url} target="_blank" rel="noreferrer noopener">Shop product <ExternalLink size={14}/></a>
            <button className="report-btn" title="Report product" onClick={()=>reportProduct(p.id)}><Flag size={14}/></button></div>
          {p.is_affiliate && <p className="disclosure">WISHÉ may earn a commission from qualifying purchases.</p>}
          <div className="comments"><div className="comment-list">{(comments[p.id]||[]).slice(-2).map(c=><p key={c.id}><b>{c.profiles?.display_name||c.profiles?.username||"Member"}</b> {c.body}</p>)}</div><div className="comment-entry"><input placeholder="Add a thoughtful comment…" value={commentDrafts[p.id]||""} onChange={e=>setCommentDrafts({...commentDrafts,[p.id]:e.target.value})}/><button onClick={()=>addComment(p.id)}>Post</button></div></div>
        </div></article>)}</section>
      {products.length===0 && <div className="empty"><Sparkles size={25}/><h3>Start your collection.</h3><p>Add a product or create a wishlist to get started.</p><button className="primary" onClick={()=>setShowWishlist(true)}>Create a wishlist</button></div>}</>}
    </main></div>
    {showWishlist && <div className="modal-backdrop"><form className="modal stack" onSubmit={createWishlist}><button type="button" className="close" onClick={()=>setShowWishlist(false)}>×</button><p className="eyebrow">NEW COLLECTION</p><h2>Create a wishlist</h2><label>Title<input required maxLength={60} value={newListTitle} onChange={e=>setNewListTitle(e.target.value)}/></label><label>Description<textarea maxLength={250} value={newListDescription} onChange={e=>setNewListDescription(e.target.value)}/></label><label>Who can see it<select value={newListVisibility} onChange={e=>setNewListVisibility(e.target.value)}><option value="public">Public</option><option value="followers">Followers only</option><option value="private">Private</option></select></label><button className="primary">Create wishlist</button></form></div>}
    {showProduct && <div className="modal-backdrop"><form className="modal stack" onSubmit={addProduct}><button type="button" className="close" onClick={()=>setShowProduct(false)}>×</button><p className="eyebrow">ADD TO YOUR COLLECTION</p><h2>Add a find</h2><label>Wishlist<select required value={selectedList} onChange={e=>setSelectedList(e.target.value)}>{wishlists.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label><label>Product name<input required value={productTitle} onChange={e=>setProductTitle(e.target.value)} maxLength={120}/></label><div className="two-col"><label>Retailer<input value={retailer} onChange={e=>setRetailer(e.target.value)} placeholder="Brand / store"/></label><label>Price (USD)<input type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)}/></label></div><label>Product image URL (optional)<input type="url" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://…"/></label><label>Retailer product URL<input type="url" required value={productUrl} onChange={e=>setProductUrl(e.target.value)} placeholder="https://…"/></label><label>Affiliate program<select value={network} onChange={e=>setNetwork(e.target.value)}>{networkOptions.map(n=><option key={n}>{n}</option>)}</select></label>{network!==networkOptions[0] && <><label>Approved tracked affiliate URL<input type="url" required value={affiliateUrl} onChange={e=>setAffiliateUrl(e.target.value)} placeholder="Paste the link from your affiliate dashboard"/></label><p className="tiny muted">Only use a link issued by a program you are approved to use. WISHÉ does not generate affiliate links yet.</p></>}<button className="primary">Save product</button></form></div>}
    <footer className="footer">WISHÉ © 2026 <span>Curate what you love.</span></footer>
  </div>;
}

function SetupScreen() {
  return <main className="setup-shell"><section className="setup-card"><div className="brand-mark">WISHÉ</div><p className="eyebrow">YOUR WORLD, WISHLISTED</p><h1>Let’s set up your foundation.</h1><p className="muted">The app code is ready. Connect your own Supabase project to turn on accounts, wishlists, and social features.</p><ol><li>Create a Supabase project.</li><li>Open the SQL Editor and run <code>supabase/schema.sql</code>.</li><li>Copy <code>.env.example</code> to <code>.env</code> and add your project URL and publishable anon key.</li><li>Run <code>npm install</code>, then <code>npm run dev</code>.</li></ol><div className="notice">Never put the Supabase service-role key in the website or share it in chat.</div></section></main>;
}
