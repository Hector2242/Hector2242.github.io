function dqdt = paratrooper_rhs_gradual(t, q, m, g, rho, ...
    A_body, Cd_body, Cd_full, d_chute, t_open, t_dur)
    % Gradual canopy opening. A is cross-sectional area.
    tau = t - t_open;                      % time since the opening began
    if tau < 0
        A  = A_body;                       % chute closed
        Cd = Cd_body;
    elseif tau < t_dur
        frac = tau / t_dur;                % 0 -> 1 over the opening
        Cd = Cd_body + frac * (Cd_full - Cd_body);
        d  = frac * d_chute;
        A  = max(A_body, pi/4 * d^2);
    else
        A  = pi/4 * d_chute^2;             % chute fully open
        Cd = Cd_full;
    end
    u = q(1);
    dudt = -g + 0.5*rho*Cd*A*u^2/m;
    dydt = u;
    dqdt = [dudt; dydt];

end
