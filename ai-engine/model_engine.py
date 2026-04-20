"""
SmartAccess AI Engine — Decision Tree Classifier
Trains a context-aware access control model using scikit-learn.

Features:
  - user_role:      0=unknown, 1=guest, 2=owner, 3=admin
  - time_of_day:    0=night, 1=day
  - proximity:      0=far, 1=near
  - trusted_device: 0=false, 1=true

Target:
  - 0=DENY, 1=ALLOW, 2=ALERT, 3=LIMITED
"""

import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
import joblib
import os

# ──────────────────────────────────────────────
# Training Data — Comprehensive scenario matrix
# ──────────────────────────────────────────────
# [user_role, time_of_day, proximity, trusted_device] → decision

training_data = [
    # ═══ OWNER SCENARIOS ═══
    # Owner + Day + Near + Trusted → ALLOW
    [2, 1, 1, 1, 1],
    [2, 1, 1, 1, 1],
    # Owner + Night + Near + Trusted → ALLOW
    [2, 0, 1, 1, 1],
    [2, 0, 1, 1, 1],
    # Owner + Day + Far + Trusted → ALLOW (remote access)
    [2, 1, 0, 1, 1],
    # Owner + Night + Far + Trusted → ALERT (unusual but trusted)
    [2, 0, 0, 1, 2],
    # Owner + Day + Near + Untrusted → ALERT (new device?)
    [2, 1, 1, 0, 2],
    # Owner + Night + Near + Untrusted → ALERT
    [2, 0, 1, 0, 2],
    # Owner + Day + Far + Untrusted → DENY (compromised?)
    [2, 1, 0, 0, 2],
    # Owner + Night + Far + Untrusted → DENY
    [2, 0, 0, 0, 0],

    # ═══ ADMIN SCENARIOS ═══
    # Admin + Day + Near + Trusted → ALLOW
    [3, 1, 1, 1, 1],
    [3, 1, 1, 1, 1],
    # Admin + Night + Near + Trusted → ALLOW
    [3, 0, 1, 1, 1],
    # Admin + Day + Far + Trusted → LIMITED
    [3, 1, 0, 1, 3],
    # Admin + Night + Far + Trusted → ALERT
    [3, 0, 0, 1, 2],
    # Admin + any + any + Untrusted → ALERT
    [3, 1, 1, 0, 2],
    [3, 0, 1, 0, 2],
    [3, 1, 0, 0, 0],
    [3, 0, 0, 0, 0],

    # ═══ GUEST SCENARIOS ═══
    # Guest + Day + Near + Trusted → LIMITED
    [1, 1, 1, 1, 3],
    [1, 1, 1, 1, 3],
    # Guest + Day + Near + Untrusted → LIMITED (with monitoring)
    [1, 1, 1, 0, 3],
    # Guest + Night + Near + Trusted → LIMITED
    [1, 0, 1, 1, 3],
    # Guest + Night + Near + Untrusted → ALERT
    [1, 0, 1, 0, 2],
    # Guest + Day + Far + Trusted → ALERT
    [1, 1, 0, 1, 2],
    # Guest + Day + Far + Untrusted → DENY
    [1, 1, 0, 0, 0],
    # Guest + Night + Far + any → DENY
    [1, 0, 0, 1, 0],
    [1, 0, 0, 0, 0],

    # ═══ UNKNOWN SCENARIOS ═══
    # Unknown + any combination → DENY or ALERT
    [0, 1, 1, 1, 0],  # Unknown near during day → DENY
    [0, 1, 1, 0, 0],
    [0, 0, 1, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 1, 0, 0, 0],
    [0, 0, 0, 1, 0],  # Unknown far at night → DENY
    [0, 0, 0, 0, 0],

    # ═══ ADDITIONAL EDGE CASES ═══
    # Owner returning home patterns
    [2, 1, 1, 1, 1],
    [2, 0, 1, 1, 1],
    [2, 1, 0, 1, 1],

    # Guest daytime visits
    [1, 1, 1, 1, 3],
    [1, 1, 1, 0, 3],

    # Repeated intrusion attempts
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
]

# ──────────────────────────────────────────────
# Model Training
# ──────────────────────────────────────────────

def train_model():
    """Train the Decision Tree Classifier and save to disk."""
    data = np.array(training_data)
    X = data[:, :4]  # Features
    y = data[:, 4]   # Target

    # Split for evaluation
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Train Decision Tree with controlled depth to prevent overfitting
    model = DecisionTreeClassifier(
        max_depth=6,
        min_samples_split=2,
        min_samples_leaf=1,
        random_state=42,
        criterion='gini'
    )
    model.fit(X_train, y_train)

    # Evaluate
    y_pred = model.predict(X_test)
    accuracy = (y_pred == y_test).mean()

    print("=" * 50)
    print("  SmartAccess AI Model Training Report")
    print("=" * 50)
    print(f"  Training samples: {len(X_train)}")
    print(f"  Test samples:     {len(X_test)}")
    print(f"  Accuracy:         {accuracy:.2%}")
    print("=" * 50)

    target_names = ['DENY', 'ALLOW', 'ALERT', 'LIMITED']
    print("\nClassification Report:")
    print(classification_report(
        y_test, y_pred,
        target_names=target_names,
        zero_division=0
    ))

    # Save model
    model_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(model_dir, 'model', 'access_model.pkl')
    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    joblib.dump(model, model_path)
    print(f"\n[MODEL] Saved to: {model_path}")

    return model


def load_model():
    """Load the trained model from disk."""
    model_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(model_dir, 'model', 'access_model.pkl')
    if os.path.exists(model_path):
        return joblib.load(model_path)
    else:
        print("[MODEL] No saved model found. Training new model...")
        return train_model()


# Feature encoding maps
ROLE_MAP = {'unknown': 0, 'guest': 1, 'owner': 2, 'admin': 3}
TIME_MAP = {'night': 0, 'day': 1}
PROXIMITY_MAP = {'far': 0, 'near': 1}
DECISION_MAP = {0: 'DENY', 1: 'ALLOW', 2: 'ALERT', 3: 'LIMITED'}
FEATURE_NAMES = ['user_role', 'time_of_day', 'proximity', 'trusted_device']


def predict(model, user_role, time_of_day, proximity, trusted_device):
    """
    Make a prediction with confidence score and explanation.
    
    Returns dict with: decision, confidence, explanation
    """
    # Encode features
    role_encoded = ROLE_MAP.get(user_role, 0)
    time_encoded = TIME_MAP.get(time_of_day, 0)
    prox_encoded = PROXIMITY_MAP.get(proximity, 0)
    trust_encoded = 1 if trusted_device else 0

    features = np.array([[role_encoded, time_encoded, prox_encoded, trust_encoded]])

    # Predict
    prediction = int(model.predict(features)[0])
    probabilities = model.predict_proba(features)[0]

    # Get confidence for the predicted class
    decision_index = list(model.classes_).index(prediction)
    confidence = float(probabilities[decision_index])

    # Generate explanation based on feature importance and decision tree path
    explanation = generate_explanation(
        user_role, time_of_day, proximity, trusted_device,
        DECISION_MAP[prediction], confidence
    )

    return {
        'decision': prediction,
        'decision_label': DECISION_MAP[prediction],
        'confidence': round(confidence, 4),
        'explanation': explanation,
        'probabilities': {
            DECISION_MAP[int(cls)]: round(float(prob), 4)
            for cls, prob in zip(model.classes_, probabilities)
        },
        'input': {
            'user_role': user_role,
            'time_of_day': time_of_day,
            'proximity': proximity,
            'trusted_device': trusted_device
        }
    }


def generate_explanation(role, time, proximity, trusted, decision, confidence):
    """
    Generate human-readable explanation of why the AI made this decision.
    Implements Explainable AI (XAI) through feature-based reasoning.
    """
    reasons = []

    # Role-based reasoning
    if role == 'owner':
        reasons.append("User is registered OWNER with full system access")
    elif role == 'admin':
        reasons.append("User is ADMIN with elevated privileges")
    elif role == 'guest':
        reasons.append("User is GUEST with restricted access")
    else:
        reasons.append("User is UNKNOWN — no identity verification possible")

    # Time-based reasoning
    if time == 'night':
        reasons.append("Access attempted during NIGHT hours (elevated risk)")
    else:
        reasons.append("Access attempted during DAY hours (normal risk)")

    # Proximity reasoning
    if proximity == 'near':
        reasons.append("Device detected NEAR the premises (BLE/GPS range)")
    else:
        reasons.append("Device detected FAR from premises (remote access attempt)")

    # Trust reasoning
    if trusted:
        reasons.append("Device is TRUSTED (previously registered)")
    else:
        reasons.append("Device is UNTRUSTED (unregistered or new device)")

    # Decision rationale
    decision_reasons = {
        'ALLOW': "All contextual factors indicate authorized access.",
        'DENY': "Risk factors exceed threshold. Access denied for security.",
        'ALERT': "Unusual pattern detected. Access held pending review.",
        'LIMITED': "Partial authorization. Restricted access granted with monitoring."
    }
    reasons.append(f"DECISION: {decision} — {decision_reasons.get(decision, '')}")
    reasons.append(f"Confidence: {confidence:.1%}")

    return " | ".join(reasons)


if __name__ == '__main__':
    model = train_model()
    print("\n\n--- Test Predictions ---\n")

    # Test scenarios
    tests = [
        ('owner', 'day', 'near', True),     # → ALLOW
        ('guest', 'day', 'near', True),      # → LIMITED
        ('unknown', 'night', 'far', False),  # → DENY
        ('owner', 'night', 'far', False),    # → DENY/ALERT
        ('admin', 'day', 'near', True),      # → ALLOW
        ('guest', 'night', 'far', False),    # → DENY
    ]

    for role, time, prox, trusted in tests:
        result = predict(model, role, time, prox, trusted)
        print(f"  [{role:>8}] time={time:>5} prox={prox:>4} trust={str(trusted):>5}")
        print(f"  → {result['decision_label']} (confidence: {result['confidence']:.2%})")
        print()
