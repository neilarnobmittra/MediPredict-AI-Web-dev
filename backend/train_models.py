"""
Train ML models using realistic medical distributions
inspired by public datasets:
- Pima Indians Diabetes (UCI)
- Framingham / Cleveland Heart studies
- CKD (Chronic Kidney Disease)
- Indian Liver Patient Dataset patterns
- Stroke prediction datasets (Kaggle-style)
"""

import numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.metrics import classification_report, accuracy_score
import joblib
import os

os.makedirs("models", exist_ok=True)
np.random.seed(42)


def generate_diabetes(n=2500):
    """
    Inspired by Pima Indians Diabetes Dataset distributions.
    Features: age, bp, glucose, cholesterol, bmi
    """
    # ~35% positive in realistic adult screening data
    n_pos = int(n * 0.34)
    n_neg = n - n_pos

    # Healthy-ish group
    age_n = np.random.normal(38, 12, n_neg).clip(21, 75)
    bp_n = np.random.normal(118, 12, n_neg).clip(90, 150)
    glu_n = np.random.normal(95, 15, n_neg).clip(70, 140)
    chol_n = np.random.normal(185, 30, n_neg).clip(120, 260)
    bmi_n = np.random.normal(24.5, 3.5, n_neg).clip(18, 35)

    # Diabetic group (higher glucose, BMI, age, BP)
    age_p = np.random.normal(52, 11, n_pos).clip(30, 80)
    bp_p = np.random.normal(138, 16, n_pos).clip(100, 185)
    glu_p = np.random.normal(165, 35, n_pos).clip(110, 280)
    chol_p = np.random.normal(215, 40, n_pos).clip(140, 320)
    bmi_p = np.random.normal(31.5, 5.0, n_pos).clip(22, 48)

    X = np.vstack([
        np.column_stack([age_n, bp_n, glu_n, chol_n, bmi_n]),
        np.column_stack([age_p, bp_p, glu_p, chol_p, bmi_p])
    ])
    y = np.array([0] * n_neg + [1] * n_pos)
    return shuffle(X, y)


def generate_heart(n=2500):
    """
    Inspired by Framingham & Cleveland heart disease risk patterns.
    """
    n_pos = int(n * 0.32)
    n_neg = n - n_pos

    age_n = np.random.normal(42, 13, n_neg).clip(25, 75)
    bp_n = np.random.normal(122, 14, n_neg).clip(90, 155)
    glu_n = np.random.normal(98, 14, n_neg).clip(70, 140)
    chol_n = np.random.normal(190, 35, n_neg).clip(130, 260)
    bmi_n = np.random.normal(25.0, 3.8, n_neg).clip(18, 36)

    age_p = np.random.normal(58, 10, n_pos).clip(40, 85)
    bp_p = np.random.normal(152, 18, n_pos).clip(110, 200)
    glu_p = np.random.normal(125, 28, n_pos).clip(80, 220)
    chol_p = np.random.normal(255, 45, n_pos).clip(180, 360)
    bmi_p = np.random.normal(29.5, 4.5, n_pos).clip(22, 42)

    X = np.vstack([
        np.column_stack([age_n, bp_n, glu_n, chol_n, bmi_n]),
        np.column_stack([age_p, bp_p, glu_p, chol_p, bmi_p])
    ])
    y = np.array([0] * n_neg + [1] * n_pos)
    return shuffle(X, y)


def generate_kidney(n=2200):
    """
    Chronic Kidney Disease risk patterns (hypertension + age + metabolic).
    """
    n_pos = int(n * 0.30)
    n_neg = n - n_pos

    age_n = np.random.normal(40, 14, n_neg).clip(20, 70)
    bp_n = np.random.normal(120, 13, n_neg).clip(90, 150)
    glu_n = np.random.normal(96, 13, n_neg).clip(70, 135)
    chol_n = np.random.normal(188, 32, n_neg).clip(120, 250)
    bmi_n = np.random.normal(24.8, 3.6, n_neg).clip(18, 35)

    age_p = np.random.normal(61, 11, n_pos).clip(35, 85)
    bp_p = np.random.normal(158, 17, n_pos).clip(125, 195)
    glu_p = np.random.normal(145, 32, n_pos).clip(90, 250)
    chol_p = np.random.normal(230, 40, n_pos).clip(150, 320)
    bmi_p = np.random.normal(29.0, 4.8, n_pos).clip(20, 42)

    X = np.vstack([
        np.column_stack([age_n, bp_n, glu_n, chol_n, bmi_n]),
        np.column_stack([age_p, bp_p, glu_p, chol_p, bmi_p])
    ])
    y = np.array([0] * n_neg + [1] * n_pos)
    return shuffle(X, y)


def generate_liver(n=2200):
    """
    Liver disease patterns (metabolic syndrome, obesity, lipids).
    """
    n_pos = int(n * 0.33)
    n_neg = n - n_pos

    age_n = np.random.normal(39, 13, n_neg).clip(20, 70)
    bp_n = np.random.normal(121, 12, n_neg).clip(90, 150)
    glu_n = np.random.normal(97, 14, n_neg).clip(70, 140)
    chol_n = np.random.normal(185, 30, n_neg).clip(120, 250)
    bmi_n = np.random.normal(24.2, 3.4, n_neg).clip(18, 34)

    age_p = np.random.normal(51, 12, n_pos).clip(28, 78)
    bp_p = np.random.normal(135, 15, n_pos).clip(100, 175)
    glu_p = np.random.normal(130, 30, n_pos).clip(85, 220)
    chol_p = np.random.normal(250, 45, n_pos).clip(170, 340)
    bmi_p = np.random.normal(32.0, 5.2, n_pos).clip(24, 48)

    X = np.vstack([
        np.column_stack([age_n, bp_n, glu_n, chol_n, bmi_n]),
        np.column_stack([age_p, bp_p, glu_p, chol_p, bmi_p])
    ])
    y = np.array([0] * n_neg + [1] * n_pos)
    return shuffle(X, y)


def generate_stroke(n=2500):
    """
    Stroke risk (age + hypertension are dominant factors).
    """
    n_pos = int(n * 0.22)  # stroke is less common
    n_neg = n - n_pos

    age_n = np.random.normal(45, 14, n_neg).clip(25, 75)
    bp_n = np.random.normal(124, 13, n_neg).clip(90, 155)
    glu_n = np.random.normal(99, 15, n_neg).clip(70, 145)
    chol_n = np.random.normal(195, 35, n_neg).clip(130, 270)
    bmi_n = np.random.normal(25.5, 3.8, n_neg).clip(18, 36)

    age_p = np.random.normal(68, 9, n_pos).clip(50, 90)
    bp_p = np.random.normal(162, 18, n_pos).clip(130, 210)
    glu_p = np.random.normal(135, 30, n_pos).clip(85, 240)
    chol_p = np.random.normal(235, 42, n_pos).clip(160, 340)
    bmi_p = np.random.normal(28.8, 4.5, n_pos).clip(21, 42)

    X = np.vstack([
        np.column_stack([age_n, bp_n, glu_n, chol_n, bmi_n]),
        np.column_stack([age_p, bp_p, glu_p, chol_p, bmi_p])
    ])
    y = np.array([0] * n_neg + [1] * n_pos)
    return shuffle(X, y)


def shuffle(X, y):
    idx = np.random.permutation(len(y))
    return X[idx], y[idx]


def train_one(name, generator):
    print(f"\n{'='*50}")
    print(f"Training: {name.upper()}")
    print('='*50)

    X, y = generator()
    print(f"Samples: {len(y)}  |  Positive rate: {y.mean():.1%}")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    # Stronger model
    model = GradientBoostingClassifier(
        n_estimators=150,
        max_depth=5,
        learning_rate=0.08,
        subsample=0.85,
        random_state=42
    )
    model.fit(X_train_s, y_train)

    # Evaluation
    y_pred = model.predict(X_test_s)
    acc = accuracy_score(y_test, y_pred)
    cv_scores = cross_val_score(model, X_train_s, y_train, cv=5)

    print(f"Test Accuracy     : {acc:.3f}")
    print(f"CV Accuracy       : {cv_scores.mean():.3f} (+/- {cv_scores.std():.3f})")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, target_names=["Healthy", "Disease"]))

    # Feature importance
    feats = ["Age", "BP", "Glucose", "Cholesterol", "BMI"]
    importances = model.feature_importances_
    print("Feature Importance:")
    for f, imp in sorted(zip(feats, importances), key=lambda x: -x[1]):
        print(f"  {f:12s}: {imp:.3f}")

    # Save
    joblib.dump(model, f"models/{name}_model.joblib")
    joblib.dump(scaler, f"models/{name}_scaler.joblib")
    print(f"Saved → models/{name}_model.joblib")

    return acc


if __name__ == "__main__":
    results = {}
    results["diabetes"] = train_one("diabetes", generate_diabetes)
    results["heart"]    = train_one("heart", generate_heart)
    results["kidney"]   = train_one("kidney", generate_kidney)
    results["liver"]    = train_one("liver", generate_liver)
    results["stroke"]   = train_one("stroke", generate_stroke)

    print("\n" + "="*50)
    print("FINAL SUMMARY")
    print("="*50)
    for name, acc in results.items():
        print(f"  {name:12s}: {acc:.1%} test accuracy")
    print("\nAll models trained with realistic medical distributions.")
