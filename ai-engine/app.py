"""
SmartAccess AI Engine — Flask API Server
Exposes the Decision Tree model via REST API.

Endpoints:
  POST /predict       — Make access decision
  GET  /health        — Health check
  GET  /model-info    — Model metadata
  POST /retrain       — Retrain the model
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from model_engine import load_model, predict, train_model
import os
import time

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# Load trained model at startup
print("[AI ENGINE] Loading model...")
model = load_model()
print("[AI ENGINE] Model loaded successfully")

# Track prediction stats
stats = {
    'total_predictions': 0,
    'decisions': {'ALLOW': 0, 'DENY': 0, 'ALERT': 0, 'LIMITED': 0},
    'started_at': time.time()
}


@app.route('/predict', methods=['POST'])
def predict_access():
    """
    POST /predict
    Make an access control decision based on context.
    
    Request Body:
    {
        "user_role": "owner" | "guest" | "admin" | "unknown",
        "time_of_day": "day" | "night",
        "proximity": "near" | "far",
        "trusted_device": true | false
    }
    
    Response:
    {
        "decision": 0-3,
        "decision_label": "ALLOW" | "DENY" | "ALERT" | "LIMITED",
        "confidence": 0.0-1.0,
        "explanation": "...",
        "probabilities": {...},
        "input": {...}
    }
    """
    try:
        data = request.get_json()

        if not data:
            return jsonify({
                'error': 'Request body is required',
                'required_fields': ['user_role', 'time_of_day', 'proximity', 'trusted_device']
            }), 400

        # Extract and validate fields
        user_role = data.get('user_role', 'unknown')
        time_of_day = data.get('time_of_day', 'day')
        proximity = data.get('proximity', 'far')
        trusted_device = data.get('trusted_device', False)

        # Validate values
        valid_roles = ['owner', 'guest', 'admin', 'unknown']
        valid_times = ['day', 'night']
        valid_proximity = ['near', 'far']

        if user_role not in valid_roles:
            return jsonify({'error': f'Invalid user_role. Valid: {valid_roles}'}), 400
        if time_of_day not in valid_times:
            return jsonify({'error': f'Invalid time_of_day. Valid: {valid_times}'}), 400
        if proximity not in valid_proximity:
            return jsonify({'error': f'Invalid proximity. Valid: {valid_proximity}'}), 400

        # Make prediction
        result = predict(model, user_role, time_of_day, proximity, trusted_device)

        # Update stats
        stats['total_predictions'] += 1
        stats['decisions'][result['decision_label']] += 1

        return jsonify(result), 200

    except Exception as e:
        print(f"[AI ENGINE] Prediction error: {str(e)}")
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 500


@app.route('/health', methods=['GET'])
def health():
    """GET /health — Health check endpoint."""
    return jsonify({
        'service': 'SmartAccess AI Engine',
        'status': 'operational',
        'model_loaded': model is not None,
        'uptime': round(time.time() - stats['started_at'], 2),
        'stats': stats
    }), 200


@app.route('/model-info', methods=['GET'])
def model_info():
    """GET /model-info — Model metadata and feature information."""
    return jsonify({
        'model_type': 'DecisionTreeClassifier',
        'framework': 'scikit-learn',
        'features': {
            'user_role': {'type': 'categorical', 'values': ['unknown', 'guest', 'owner', 'admin'], 'encoding': [0, 1, 2, 3]},
            'time_of_day': {'type': 'categorical', 'values': ['night', 'day'], 'encoding': [0, 1]},
            'proximity': {'type': 'categorical', 'values': ['far', 'near'], 'encoding': [0, 1]},
            'trusted_device': {'type': 'boolean', 'values': [False, True], 'encoding': [0, 1]}
        },
        'outputs': {
            0: 'DENY',
            1: 'ALLOW',
            2: 'ALERT',
            3: 'LIMITED'
        },
        'feature_importances': dict(zip(
            ['user_role', 'time_of_day', 'proximity', 'trusted_device'],
            [round(float(x), 4) for x in model.feature_importances_]
        )) if model else {},
        'tree_depth': model.get_depth() if model else 0,
        'n_leaves': model.get_n_leaves() if model else 0
    }), 200


@app.route('/retrain', methods=['POST'])
def retrain():
    """POST /retrain — Retrain the model with current dataset."""
    global model
    try:
        model = train_model()
        return jsonify({
            'success': True,
            'message': 'Model retrained successfully',
            'tree_depth': model.get_depth(),
            'n_leaves': model.get_n_leaves()
        }), 200
    except Exception as e:
        return jsonify({'error': f'Retrain failed: {str(e)}'}), 500


if __name__ == '__main__':
    port = int(os.environ.get('AI_ENGINE_PORT', 5001))
    print(f"\n{'=' * 50}")
    print(f"  SmartAccess AI Engine")
    print(f"{'=' * 50}")
    print(f"  API:    http://localhost:{port}")
    print(f"  Model:  DecisionTreeClassifier")
    print(f"{'=' * 50}\n")
    app.run(host='0.0.0.0', port=port, debug=True)
