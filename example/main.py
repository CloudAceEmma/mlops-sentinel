import os
import random
import time

import google.genai as genai
import mlflow
from dotenv import load_dotenv


def main():
    load_dotenv()

    # Turn on auto tracing for Gemini
    mlflow.gemini.autolog()

    mlflow.set_tracking_uri("http://localhost:5000")

    # Configure the SDK with your API key.
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

    scenarios: list[str] = ["Customer Bot", "Booking Agent", "Automation"]

    prompts: list[str] = [
        "The opposite of hot is",
        "Write a haiku about coding.",
        "What represents the number 42?",
        "Explain quantum computing to a 5 year old.",
        "List 3 benefits of exercise.",
        "Translate 'Hello world' to Spanish.",
        "What is the capital of France?",
        "Generate a python function to add two numbers.",
    ]

    models: list[str] = ["gemini-2.5-flash", "gemini-2.5-pro"]

    print("Generating random traffic...")

    for i in range(10):
        model = random.choice(models)
        prompt = random.choice(prompts)
        scenario = random.choice(scenarios)

        mlflow.set_experiment(scenario)

        print(f"Request {i+1}: Model={model}, Prompt='{prompt}'")

        try:
            # Use the generate_content method to generate responses to your prompts.
            response = client.models.generate_content(model=model, contents=prompt)
            # Access text via property if available, or just print object representation
            print(f"  Response received.")

            last_trace = mlflow.get_trace(mlflow.get_last_active_trace_id())

            if last_trace:
                # Generate random feedback score: 1.0 (Good) or -1.0 (Bad) or 0.0
                feedback_value = random.choice([1.0, 1.0, 0.0, -1.0])

                #  Log feedback using the trace's request_id
                mlflow.log_feedback(
                    trace_id=last_trace.info.request_id,
                    name="relevance",
                    value=feedback_value,
                )
                print(f"  Feedback added: {feedback_value}")

        except Exception as e:
            print(f"  Error: {e}")

        time.sleep(30)


if __name__ == "__main__":
    main()
