import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDungeonStore } from '../../stores/dungeonStore';
import schoolsData from '../../data/schools.json';
import type { School, SchoolDefinition } from '../../types/dungeon';
import { getSchoolPassive } from '../../utils/gameLogic';

const schools = schoolsData as SchoolDefinition[];

export default function RegisterScreen() {
  const navigate = useNavigate();
  const store = useDungeonStore();

  const [selectedSchool, setSelectedSchool] = useState<School>('cultivation');
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState(false);
  const handleRegister = () => {
    setRegistering(true);
    store.initPlayer({ displayName: '修行者', school: selectedSchool });
    store.recordDailyLogin();
    store.saveToLocalStorage();
    if (!localStorage.getItem('dungeon_player')) {
      setError('无法保存角色，请检查本机存储空间后重试');
      setRegistering(false);
      return;
    }
    store.setView('map');
    navigate('/map');
  };

  return (
    <div style={{
      minHeight: '100vh', background: "linear-gradient(180deg, rgba(5,12,20,0.30), rgba(3,7,12,0.82)), url('/dungeon-art-v3/home.webp') center/cover no-repeat",
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
    }}>
      <div style={{ maxWidth: '550px', width: '100%' }}>
        <h2 style={{
          fontFamily: 'var(--pixel-font)', fontSize: 14, color: 'var(--gold)',
          textAlign: 'center', marginBottom: 8,
        }}>
          🏯 选择你的修行流派
        </h2>
        <p style={{ color: 'var(--text-dim)', fontSize: 12, textAlign: 'center', marginBottom: 20 }}>
          选定流派后即可进入秘境
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          {schools.map(school => (
            <div
              key={school.id}
              onClick={() => setSelectedSchool(school.id)}
              style={{
                cursor: 'pointer',
                borderColor: selectedSchool === school.id ? school.themeColor : 'var(--border-pixel)',
                borderWidth: selectedSchool === school.id ? 3 : 'var(--pixel-border)',
                transition: 'all 0.15s',
                background: selectedSchool === school.id ? school.bgGradient : 'var(--bg-card)',
              }}
              className="pixel-card"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 28 }}>{school.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: school.themeColor }}>
                    {school.name} · {school.subtitle}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4, lineHeight: 1.6 }}>
                    {school.description.slice(0, 80)}...
                  </div>
                  <div style={{ fontSize: 11, color: school.themeColor, marginTop: 6, lineHeight: 1.6 }}>
                    被动：{getSchoolPassive(school.id).name} · {getSchoolPassive(school.id).description}
                  </div>
                </div>
                {selectedSchool === school.id && (
                  <span style={{ color: school.themeColor, fontSize: 20 }}>✅</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div style={{ color: 'var(--hp-red)', fontSize: 12, marginBottom: 12, padding: 8, background: 'rgba(255,51,51,0.1)', border: '1px solid var(--hp-red)' }}>
            ⚠️ {error}
          </div>
        )}

        <button
          className="pixel-btn primary"
          onClick={handleRegister}
          disabled={registering}
          style={{ width: '100%', fontSize: 16, padding: 14 }}
        >
          {registering ? '🏰 正在进入秘境...' : '🏰 进入秘境'}
        </button>

        <button
          className="pixel-btn"
          onClick={() => navigate('/')}
          style={{ width: '100%', marginTop: 8, fontSize: 12 }}
        >
          ← 返回标题
        </button>

        <p style={{ color: 'var(--text-dim)', fontSize: 10, textAlign: 'center', marginTop: 16 }}>
          角色和挑战进度仅保存在本机
        </p>
      </div>
    </div>
  );
}
