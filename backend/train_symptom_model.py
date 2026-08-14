"""
Symptom → Multi-disease ML model
Trains RandomForest on realistic symptom-disease mappings
inspired by public disease-symptom datasets (Kaggle-style).
"""
import numpy as np
import joblib
import os
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, classification_report

os.makedirs("models", exist_ok=True)
np.random.seed(42)

# 40 common symptoms
SYMPTOMS = [
    "fever", "cough", "fatigue", "headache", "nausea", "vomiting", "diarrhea",
    "chest_pain", "shortness_of_breath", "dizziness", "sore_throat", "runny_nose",
    "body_ache", "joint_pain", "abdominal_pain", "loss_of_appetite", "weight_loss",
    "increased_thirst", "frequent_urination", "blurred_vision", "skin_rash",
    "itching", "swelling", "high_bp", "low_bp", "palpitations", "anxiety",
    "depression_mood", "insomnia", "sweating", "chills", "yellow_skin",
    "dark_urine", "blood_in_urine", "burning_urination", "constipation",
    "heartburn", "wheezing", "sneezing", "numbness"
]

# Disease → typical symptoms (medical knowledge based)
DISEASE_SYMPTOMS = {
    "Common Cold": ["runny_nose", "sneezing", "sore_throat", "cough", "headache", "fatigue"],
    "Influenza": ["fever", "cough", "body_ache", "fatigue", "headache", "chills", "sore_throat"],
    "COVID-19": ["fever", "cough", "shortness_of_breath", "fatigue", "loss_of_appetite", "headache", "body_ache"],
    "Viral Fever": ["fever", "body_ache", "headache", "fatigue", "chills", "loss_of_appetite"],
    "Dengue": ["fever", "headache", "body_ache", "joint_pain", "nausea", "fatigue", "skin_rash"],
    "Malaria": ["fever", "chills", "sweating", "headache", "nausea", "fatigue", "body_ache"],
    "Typhoid": ["fever", "abdominal_pain", "headache", "loss_of_appetite", "diarrhea", "fatigue", "constipation"],
    "Pneumonia": ["fever", "cough", "shortness_of_breath", "chest_pain", "fatigue", "chills"],
    "Tuberculosis": ["cough", "fever", "weight_loss", "fatigue", "night_sweats", "loss_of_appetite"],
    "Asthma": ["shortness_of_breath", "wheezing", "cough", "chest_pain"],
    "Diabetes": ["increased_thirst", "frequent_urination", "fatigue", "blurred_vision", "weight_loss", "loss_of_appetite"],
    "Heart Disease": ["chest_pain", "shortness_of_breath", "palpitations", "dizziness", "fatigue", "sweating"],
    "Hypertension": ["headache", "dizziness", "chest_pain", "shortness_of_breath", "palpitations", "high_bp"],
    "Stroke Risk": ["numbness", "dizziness", "headache", "blurred_vision", "shortness_of_breath"],
    "Kidney Disease": ["fatigue", "swelling", "frequent_urination", "blood_in_urine", "nausea", "loss_of_appetite"],
    "Liver Disease": ["yellow_skin", "dark_urine", "fatigue", "abdominal_pain", "nausea", "loss_of_appetite"],
    "Gastritis": ["abdominal_pain", "nausea", "vomiting", "loss_of_appetite", "heartburn"],
    "GERD": ["heartburn", "chest_pain", "nausea", "sore_throat", "cough"],
    "Food Poisoning": ["nausea", "vomiting", "diarrhea", "abdominal_pain", "fever", "chills"],
    "UTI": ["burning_urination", "frequent_urination", "abdominal_pain", "fever", "blood_in_urine"],
    "Migraine": ["headache", "nausea", "vomiting", "blurred_vision", "dizziness"],
    "Arthritis": ["joint_pain", "swelling", "body_ache", "fatigue"],
    "Anemia": ["fatigue", "dizziness", "shortness_of_breath", "palpitations", "loss_of_appetite"],
    "Anxiety": ["anxiety", "palpitations", "sweating", "insomnia", "dizziness", "shortness_of_breath"],
    "Depression": ["depression_mood", "fatigue", "insomnia", "loss_of_appetite", "anxiety"],
    "Thyroid Disorders": ["fatigue", "weight_loss", "palpitations", "sweating", "insomnia", "anxiety"],
    "Skin Disease": ["skin_rash", "itching", "swelling"],
    "PCOS": ["weight_loss", "fatigue", "depression_mood", "acne_proxy"],
}

# Fix PCOS symptoms to only use known list
DISEASE_SYMPTOMS["PCOS"] = ["fatigue", "weight_loss", "depression_mood", "loss_of_appetite", "anxiety"]
DISEASE_SYMPTOMS["Tuberculosis"] = ["cough", "fever", "weight_loss", "fatigue", "sweating", "loss_of_appetite"]

def generate_samples(n_per_disease=120):
    X, y = [], []
    for disease, typical in DISEASE_SYMPTOMS.items():
        for _ in range(n_per_disease):
            vec = np.zeros(len(SYMPTOMS))
            # Include most typical symptoms with noise
            for s in typical:
                if s in SYMPTOMS:
                    if np.random.rand() < 0.85:
                        vec[SYMPTOMS.index(s)] = 1
            # Random extra symptoms (noise)
            for _ in range(np.random.randint(0, 3)):
                idx = np.random.randint(0, len(SYMPTOMS))
                if np.random.rand() < 0.15:
                    vec[idx] = 1
            # Sometimes miss a symptom
            for s in typical:
                if s in SYMPTOMS and np.random.rand() < 0.12:
                    vec[SYMPTOMS.index(s)] = 0
            X.append(vec)
            y.append(disease)
    X, y = np.array(X), np.array(y)
    idx = np.random.permutation(len(y))
    return X[idx], y[idx]

print("Generating symptom-disease dataset...")
X, y = generate_samples(150)
print(f"Samples: {len(y)}, Diseases: {len(set(y))}, Symptoms: {len(SYMPTOMS)}")

le = LabelEncoder()
y_enc = le.fit_transform(y)

X_train, X_test, y_train, y_test = train_test_split(X, y_enc, test_size=0.2, random_state=42, stratify=y_enc)

models = {
    "RandomForest": RandomForestClassifier(n_estimators=200, max_depth=12, random_state=42, n_jobs=-1),
    "GradientBoosting": GradientBoostingClassifier(n_estimators=100, max_depth=5, random_state=42),
}

best_name, best_model, best_acc = None, None, 0
results = {}

for name, model in models.items():
    print(f"\nTraining {name}...")
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    acc = accuracy_score(y_test, pred)
    cv = cross_val_score(model, X_train, y_train, cv=3).mean()
    results[name] = {"accuracy": acc, "cv": cv}
    print(f"  Test Acc: {acc:.3f} | CV: {cv:.3f}")
    if acc > best_acc:
        best_acc, best_name, best_model = acc, name, model

print(f"\nBest model: {best_name} ({best_acc:.3f})")
print(classification_report(y_test, best_model.predict(X_test), target_names=le.classes_, zero_division=0))

joblib.dump(best_model, "models/symptom_disease_model.joblib")
joblib.dump(le, "models/symptom_label_encoder.joblib")
joblib.dump(SYMPTOMS, "models/symptom_list.joblib")
joblib.dump(results, "models/symptom_model_metrics.joblib")
joblib.dump(DISEASE_SYMPTOMS, "models/disease_symptom_map.joblib")
print("Saved symptom model artifacts.")
