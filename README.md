# Geometric Progression Analyzer

An interactive web-based calculator designed to compute the **Nth term of a Geometric Progression (GP)** with accurate results, mathematical derivations, and calculation history.

## Overview

The Geometric Progression Analyzer is a Python Flask-based web application that simplifies geometric progression calculations. Users can enter the first term, common ratio, and term position to calculate the required Nth term instantly.

The application also provides automatic step-by-step mathematical explanations and stores previous calculations using SQLite.

## Features

- **Nth Term Calculation:** Computes any term in a geometric progression.
- **Step-by-Step Solution:** Displays the complete mathematical derivation.
- **Interactive Visualizations:** Graphical representation of geometric progression values.
- **Formula Reference:** Explains the formula, variables, and special cases.
- **Calculation History:** Saves and retrieves previous calculations.
- **Input Validation:** Handles invalid inputs and mathematical edge cases.
- **SQLite Persistence:** Maintains calculation records in a database.
- **Responsive Interface:** Clean and user-friendly web design.

## Mathematical Formula

The Nth term of a Geometric Progression is calculated using:

\[
a_n = a \times r^{(n-1)}
\]

Where:

- \(a_n\) = Nth term
- \(a\) = First term
- \(r\) = Common ratio
- \(n\) = Position of the required term

### Example

Given:

- First term (a) = 2
- Common ratio (r) = 2
- Position (n) = 4

Calculation:

\[
a_4 = 2 \times 2^{(4-1)}
\]

\[
a_4 = 2 \times 2^3
\]

\[
\boxed{a_4 = 16}
\]

**Final Result: 16**

## Technology Stack

| Category | Technologies |
|---|---|
| Programming Language | Python |
| Backend Framework | Flask |
| Frontend | HTML, CSS, JavaScript |
| Database | SQLite |
| Architecture | Client–Server Architecture |
| Mathematical Computation | Python Decimal Arithmetic |

## Application Modules

1. **Home:** Introduction to the calculator and its functionality.
2. **Calculator:** Accepts input values and calculates the Nth term.
3. **Steps:** Displays automatic mathematical derivations.
4. **Formula:** Provides mathematical explanations and special cases.
5. **History:** Displays saved calculations with inspection and deletion options.

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/kancharla-vyshnavi/Geometric-Progression-Analyzer.git
```

### 2. Navigate to the Project Folder

```bash
cd Geometric-Progression-Analyzer
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Environment

**Windows:**
```bash
venv\Scripts\activate
```

**macOS / Linux:**
```bash
source venv/bin/activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Run the Application

```bash
python app.py
```

Open your browser and navigate to:

```text
http://127.0.0.1:5000/
```

*Note: The startup command assumes your Flask entry-point file is named `app.py`.*

## Project Architecture

The application follows a client–server architecture:

- **Client:** Provides the user interface and accepts input.
- **Flask Server:** Validates inputs and performs mathematical calculations.
- **SQLite Database:** Stores and retrieves calculation history.
- **Response:** Returns calculated results and step-by-step explanations to the interface.

## Learning Outcomes

Through this project, I explored:

- Python application development.
- Flask-based web application development.
- Client–server architecture.
- Database integration using SQLite.
- Mathematical computation and input validation.
- Frontend and backend integration.

## Future Enhancements

- Support for additional sequence calculations.
- Export calculation results as PDF.
- Enhanced mathematical visualizations.
- Additional mathematical analysis tools.

## Author

**Vyshnavi**

B.Tech Student | Python | Machine Learning | Web Development

GitHub: [@kancharla-vyshnavi](https://github.com/kancharla-vyshnavi)

---

*Developed as a Python-based mathematical web application to make Geometric Progression calculations simple, accurate, and interactive.*
