/*
  BRIDGE (temporary). Provides the same calls the site already makes (window.supabase.createClient
  with from/select/eq/insert/update/delete, auth, rpc('is_staff')) but sends them to the Amplify backend.
  This means admin.js, leads.js and cms.js work without rewriting. Remove once the code is fully migrated.
*/
(function () {
  var SDK_URL = "https://cdn.jsdelivr.net/npm/@aws-amplifygen3/backend-client-js/+esm";

  function errorOf(e) {
    var code = e && e.code;
    if (code === "EMAIL_NOT_VERIFIED") return { message: "Please verify your email before signing in." };
    if (code === "INVALID_CREDENTIALS" || /invalid/i.test((e && e.message) || "")) return { message: "Incorrect email or password." };
    return { message: (e && (e.message || code)) || "Something went wrong. Please try again." };
  }

  function makeClient(url, key) {
    var ready = import(SDK_URL).then(function (m) { return m.createClient(url, key); });
    var user = null;

    function runQuery(q) {
      return ready.then(function (b) {
        if (q.op === "select") {
          // Fetch the rows the database allows, then filter, sort and limit here (small tables).
          return b.from(q.table).select("*").then(function (res) {
            var rows = (res && res.data) || [];
            q.filters.forEach(function (f) {
              rows = rows.filter(function (r) { return String(r[f[0]]) === String(f[1]); });
            });
            if (q.order) {
              var col = q.order[0], asc = q.order[1];
              rows = rows.slice().sort(function (a, b2) {
                return (a[col] > b2[col] ? 1 : a[col] < b2[col] ? -1 : 0) * (asc ? 1 : -1);
              });
            }
            if (q.limit) rows = rows.slice(0, q.limit);
            return { data: rows, error: null };
          });
        }
        // Writes: filters must be applied on the server. Refuse rather than touch every row by accident.
        var builder = b.from(q.table);
        if (q.op === "insert") builder = builder.insert(q.payload);
        if (q.op === "update") builder = builder.update(q.payload);
        if (q.op === "delete") builder = builder.delete();
        if (q.filters.length) {
          if (typeof builder.eq !== "function") throw new Error("Filtered writes are not supported by this bridge.");
          q.filters.forEach(function (f) { builder = builder.eq(f[0], f[1]); });
        }
        return Promise.resolve(builder).then(function (res) {
          return { data: (res && res.data) || null, error: res && res.error ? errorOf(res.error) : null };
        });
      }).catch(function (e) { return { data: null, error: errorOf(e) }; });
    }

    function from(table) {
      var q = { table: table, op: "select", filters: [], payload: null, order: null, limit: null, cols: "*" };
      var api = {
        select: function (c) { q.cols = c || "*"; return api; },
        eq: function (c, v) { q.filters.push([c, v]); return api; },
        order: function (c, o) { q.order = [c, !(o && o.ascending === false)]; return api; },
        limit: function (n) { q.limit = n; return api; },
        insert: function (row) { q.op = "insert"; q.payload = row; return api; },
        update: function (p) { q.op = "update"; q.payload = p; return api; },
        delete: function () { q.op = "delete"; return api; },
        then: function (res, rej) { return runQuery(q).then(res, rej); }
      };
      return api;
    }

    function rpc(name) {
      if (name !== "is_staff") return Promise.resolve({ data: null, error: { message: "Unknown function " + name } });
      if (!user) return Promise.resolve({ data: false, error: null });
      return from("staff").then(function (r) {
        var ok = (r.data || []).some(function (row) { return row.user_id === user.id; });
        return { data: ok, error: null };
      });
    }

    return {
      from: from,
      rpc: rpc,
      auth: {
        getSession: function () {
          return ready.then(function (b) { return b.auth.getSession(); }).then(function (r) {
            var data = r && r.data;
            var session = data && data.session;
            var account = data && (data.user || (session && session.user));
            user = session && account && account.id ? { id: account.id, email: account.email || "" } : null;
            return { data: { session: user ? { user: user } : null }, error: null };
          }).catch(function (e) { console.error("AES session error:", e); user = null; return { data: { session: null }, error: errorOf(e) }; });
        },
        signInWithPassword: function (cred) {
          return ready.then(function (b) {
            return b.auth.signIn.email({ email: cred.email, password: cred.password });
          }).then(function (r) {
            if (r && r.error) return { data: null, error: errorOf(r.error) };
            return { data: {}, error: null };
          }).catch(function (e) { return { data: null, error: errorOf(e) }; });
        },
        // Create a login account for someone else (Super Admin "Create user").
        // Uses a direct auth request so the new account's session is NOT
        // stored and the signed-in admin stays signed in.
        createUser: function (cred) {
          var base = String(url || "").replace(/\/+$/, "");
          return fetch(base + "/auth/sign-up/email", {
            method: "POST",
            headers: { "Content-Type": "application/json", "apikey": key },
            body: JSON.stringify({
              name: cred.name || cred.email,
              email: cred.email,
              password: cred.password,
              callbackURL: window.location.origin + "/admin.html"
            })
          }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
              if (!res.ok) {
                var msg = (body && (body.message || body.code)) || ("Could not create user (HTTP " + res.status + ")");
                if (/already exists/i.test(msg)) msg = "An account with this email already exists. Use 'Add an existing Authentication user' below instead.";
                return { data: null, error: { message: msg } };
              }
              var created = body && (body.user || body.data && body.data.user);
              if (!created || !created.id) return { data: null, error: { message: "User may have been created, but no user ID was returned. Check Amplify > Authentication, then add them below." } };
              return { data: { user: created }, error: null };
            });
          }).catch(function (e) { return { data: null, error: errorOf(e) }; });
        },
        signOut: function () {
          user = null;
          return ready.then(function (b) { return b.auth.signOut(); }).then(function () { return { error: null }; })
            .catch(function (e) { return { error: errorOf(e) }; });
        }
      },
      storage: {
        from: function () {
          return {
            upload: function () { return Promise.resolve({ data: null, error: { message: "File uploads are not connected to the new backend yet." } }); },
            getPublicUrl: function () { return { data: { publicUrl: null } }; }
          };
        }
      }
    };
  }

  window.supabase = { createClient: makeClient };
})();
