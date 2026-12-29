import numpy as np

from mku import footalign as fa


def _measure(corr_true_inv, noise=0.0, seed=0):
    rng = np.random.default_rng(seed)
    return [np.add(fa.apply(corr_true_inv, t), rng.normal(0, noise, 2)).tolist() for t in fa.TARGETS]


def test_translation_only_one_point():
    c = fa.fit([[620, 420]], [[640, 400]])
    assert fa.apply(c, (620, 420)) == [640, 400]


def test_affine_recovers_scale_and_shift():
    # model ayakları merkezden %10 uzağa ve 30 px yukarı kaydırıyor
    distort = [1.1, 0.0, -64.0, 0.0, 1.1, -66.0]
    meas = _measure(distort, noise=2.0)
    c = fa.fit(meas, fa.TARGETS)
    err = fa.residuals(c, meas, fa.TARGETS)
    before = fa.residuals(fa.IDENTITY, meas, fa.TARGETS)
    assert max(err) < 6 and np.mean(before) > 30
    # alanın başka yerinde de düzeltir
    p = fa.apply(distort, (1100, 150))
    q = fa.apply(c, p)
    assert np.hypot(q[0] - 1100, q[1] - 150) < 8


def test_absurd_fit_falls_back_to_translation():
    meas = [[640, 400], [640, 400], [640, 401]]          # oyuncu hep aynı yerde durmuş
    c = fa.fit(meas, fa.TARGETS[:3])
    assert c[0] == 1.0 and c[4] == 1.0 and c[1] == 0.0


def test_from_settings_legacy_offset():
    c = fa.from_settings({"foot_offset": [-16.6, 23.2]})
    assert fa.apply(c, (100, 100)) == [83.4, 123.2]
