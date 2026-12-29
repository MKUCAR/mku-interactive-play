"""Sinyal filtreleri: One-Euro (Casiez 2012) ve basit yardımcılar."""
from __future__ import annotations

import math


class LowPass:
    def __init__(self):
        self.y = None

    def __call__(self, x: float, a: float) -> float:
        self.y = x if self.y is None else a * x + (1 - a) * self.y
        return self.y


class OneEuro:
    def __init__(self, min_cutoff: float = 1.2, beta: float = 0.02, d_cutoff: float = 1.0):
        self.min_cutoff, self.beta, self.d_cutoff = min_cutoff, beta, d_cutoff
        self.x = LowPass()
        self.dx = LowPass()
        self.t = None
        self.prev = None
        self.speed = 0.0

    @staticmethod
    def _alpha(cutoff: float, dt: float) -> float:
        tau = 1.0 / (2 * math.pi * cutoff)
        return 1.0 / (1.0 + tau / dt)

    def __call__(self, x: float, t: float) -> float:
        if self.t is None or t <= self.t:
            self.t = t
            self.prev = x
            self.x.y = x
            self.dx.y = 0.0
            return x
        dt = t - self.t
        self.t = t
        d = (x - self.prev) / dt
        self.prev = x
        ed = self.dx(d, self._alpha(self.d_cutoff, dt))
        self.speed = ed
        cutoff = self.min_cutoff + self.beta * abs(ed)
        return self.x(x, self._alpha(cutoff, dt))


class OneEuro2D:
    def __init__(self, **kw):
        self.fx, self.fy = OneEuro(**kw), OneEuro(**kw)

    def __call__(self, x: float, y: float, t: float):
        return self.fx(x, t), self.fy(y, t)

    @property
    def speed(self) -> float:
        return math.hypot(self.fx.speed, self.fy.speed)
