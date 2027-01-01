async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }
  return response.json();
}

function cell(text, className) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

async function render() {
  const [results, sample] = await Promise.all([
    loadJson("./data/eval-results.json"),
    loadJson("./data/sample-call.json"),
  ]);

  document.getElementById("score").textContent =
    `${results.passed}/${results.total} cases passed · ${results.passRatePercent}%`;

  const body = document.getElementById("results-body");
  for (const result of results.results) {
    const row = document.createElement("tr");
    row.append(
      cell(result.id),
      cell(result.suite),
      cell(result.passed ? "pass" : "fail", result.passed ? "pass" : "fail"),
      cell(result.detail),
    );
    body.append(row);
  }

  document.getElementById("sample-call").textContent = JSON.stringify(sample, null, 2);
}

render().catch((error) => {
  document.getElementById("score").textContent = error.message;
});
