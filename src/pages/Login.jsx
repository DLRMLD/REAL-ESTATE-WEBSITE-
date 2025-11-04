// src/pages/Login.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  GithubAuthProvider
} from "firebase/auth";
import {
  doc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import { auth, firestore } from "../firebase"; // <-- use shared instances

// create/update Firestore user doc
async function createUserRecord(user) {
  const userRef = doc(firestore, "users", user.uid);
  await setDoc(
    userRef,
    {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || "",
      photoURL: user.photoURL || "",
      provider: user.providerData[0]?.providerId || "unknown",
      lastLogin: serverTimestamp()
    },
    { merge: true }
  );
}

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        navigate("/"); // already signed in
      } else {
        setInitializing(false);
      }
    });
    return unsub;
  }, [navigate]);

  if (initializing) return <div className="login-loading">Loading...</div>;

  const signInWithProvider = async (provider) => {
    try {
      const { user } = await signInWithPopup(auth, provider);
      await createUserRecord(user);
      navigate("/");
    } catch (err) {
      console.error("Auth error:", err);
      alert(err.message);
    }
  };

  const handleEmailSignIn = async (e) => {
    e.preventDefault();
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      await createUserRecord(user);
      navigate("/");
    } catch (err) {
      console.error("Email sign-in error:", err);
      alert(err.message);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <img
          src="https://cdn.realestate.com.au/assets/logos/red-house.svg"
          alt="RealEstate Logo"
          className="logo"
        />
        <h2>Sign in or Create account</h2>
        <p className="account-info">Use one of these to continue:</p>

        {showEmailForm ? (
          <form className="form-section" onSubmit={handleEmailSignIn}>
            <input
              type="email"
              placeholder="Email address"
              className="email-input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              className="password-input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" className="continue-btn">
              Sign In
            </button>
          </form>
        ) : (
          <div className="social-buttons">
            <button
              className="social-btn google"
              onClick={() => signInWithProvider(new GoogleAuthProvider())}
            >
              Continue with Google
            </button>
            <button
              className="social-btn github"
              onClick={() => signInWithProvider(new GithubAuthProvider())}
            >
              Continue with GitHub
            </button>
          </div>
        )}

        <p className="sign-in-link">
          {showEmailForm ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowEmailForm(false)}
            >
              Use social login
            </button>
          ) : (
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowEmailForm(true)}
            >
              Already have an account? Sign In
            </button>
          )}
        </p>

        <p className="terms">
          By continuing, you agree to the <a href="#">Terms of Use</a> and our{" "}
          <a href="#">Privacy Policy</a>.
        </p>
      </div>
    </div>
  );
};

export default Login;
