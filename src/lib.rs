//! Schwarzschild null rays. Distances use r_g = GM/c², observer at infinity.
//! Spherical symmetry reduces every path to one plane. For u = 1/r,
//! (du/dφ)² = b⁻² - u² + 2u³. Evolving the second derivative handles
//! the radial turning point without a branch or a singular integrand.

use std::f64::consts::PI;
use std::sync::OnceLock;

const COLS: usize = 1793;
const STEPS: usize = 384;
const MAX_PHI: f64 = 3.0 * PI;
const CRITICAL: f64 = 5.196_152_422_706_632;
const EXTENT: f64 = 96.0;

#[derive(Clone, Copy)]
struct State {
    u: f64,
    v: f64,
}

fn advance(y: State, h: f64) -> State {
    let a = |u: f64| u * (3.0 * u - 1.0);
    let half = h * 0.5;
    let k1 = a(y.u);
    let v2 = y.v + half * k1;
    let k2 = a(y.u + half * y.v);
    let v3 = y.v + half * k2;
    let k3 = a(y.u + half * v2);
    let v4 = y.v + h * k3;
    let k4 = a(y.u + h * v3);
    State {
        u: y.u + h * (y.v + 2.0 * v2 + 2.0 * v3 + v4) / 6.0,
        v: y.v + h * (k1 + 2.0 * k2 + 2.0 * k3 + k4) / 6.0,
    }
}

// Closely spaced rays on both sides of the critical curve resolve winding.
fn impact(i: usize) -> f64 {
    let x = 2.0 * i as f64 / (COLS - 1) as f64 - 1.0;
    CRITICAL
        + if x < 0.0 {
            -CRITICAL * x * x
        } else {
            EXTENT * x * x
        }
}

// First STEPS+1 rows store u(φ); one last row stores the escape angle
// or -1. Beyond a horizon u=1, beyond infinity u=0, both outside the disk.
fn trace(b: f64, mut save: impl FnMut(usize, f32)) -> f64 {
    let h = MAX_PHI / STEPS as f64;
    let mut y = State {
        u: 0.0,
        v: 1.0 / b.max(0.01),
    };
    let mut escaped = -1.0;
    let mut done = false;
    save(0, 0.0);
    for j in 1..=STEPS {
        if !done {
            let prev = y;
            y = advance(y, h);
            if y.u >= 0.5 || !y.u.is_finite() {
                done = true;
                y.u = 1.0;
            } else if y.u <= 0.0 {
                done = true;
                escaped = h * ((j - 1) as f64 + prev.u / (prev.u - y.u));
                y.u = 0.0;
            }
        }
        save(j, y.u as f32);
    }
    escaped
}

#[unsafe(no_mangle)]
pub extern "C" fn columns() -> usize {
    COLS
}
#[unsafe(no_mangle)]
pub extern "C" fn steps() -> usize {
    STEPS
}

/// A single immutable allocation; the caller copies its bytes without freeing it.
#[unsafe(no_mangle)]
pub extern "C" fn rays() -> *const f32 {
    static TABLE: OnceLock<Vec<f32>> = OnceLock::new();
    TABLE
        .get_or_init(|| {
            let mut values = vec![0.0; COLS * (STEPS + 2)];
            for i in 0..COLS {
                let exit = trace(impact(i), |j, u| values[j * COLS + i] = u);
                values[(STEPS + 1) * COLS + i] = exit as f32;
            }
            values
        })
        .as_ptr()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn critical_orbit_and_sampling() {
        assert_eq!(impact(COLS / 2), CRITICAL);
        assert!(impact(0).abs() < 1e-14);
        assert_eq!(trace(5.18, |_, _| {}), -1.0);
        assert!(trace(5.21, |_, _| {}) > 2.0 * PI);
        let mut end = 0.0;
        trace(CRITICAL, |_, u| end = u);
        assert!((end - 1.0 / 3.0).abs() < 0.001);
    }
    #[test]
    fn weak_field() {
        let angle = trace(100., |_, _| {});
        assert!((angle - PI - 0.04).abs() < 0.0015);
    }
    #[test]
    fn null_invariant() {
        let mut y = State {
            u: 0.0,
            v: 1.0 / 7.0,
        };
        for _ in 0..146 {
            y = advance(y, MAX_PHI / STEPS as f64);
            let e = y.v * y.v + y.u * y.u - 2.0 * y.u.powi(3);
            assert!((e - 1.0 / 49.0).abs() < 1e-8);
        }
    }
}
