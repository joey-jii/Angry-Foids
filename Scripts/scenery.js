// Generated from WebUI/background.html (no zoom, no own loop)
const Scenery = (() => {
let viewW = 1920, viewH = 1080, ctx;
const camera = { zoom: 1 }, WORLD_WIDTH = 1920, WORLD_HEIGHT = 1080, GROUND_Y = WORLD_HEIGHT * 0.78;
// // 2. SEEDED RANDOM & PROCEDURAL HELPERS
      // ==========================================
      let seed = 66613;
      function rand() {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      }

      // ==========================================
      // 3. SCENE DATA GENERATION (Terrain, Grass, Rocks, Particles)
      // ==========================================
      const terrainPoints = [];
      const terrainSegments = 64;
      for (let i = 0; i <= terrainSegments; i++) {
        const x = (i / terrainSegments) * (WORLD_WIDTH + 600) - 300;
        // Subtle natural undulations so the ground remains flat & playable
        const wave = Math.sin(i * 0.45) * 4.5 + Math.cos(i * 1.15) * 2.5 + (rand() - 0.5) * 2;
        terrainPoints.push({ x, y: GROUND_Y + wave });
      }

      function getGroundY(x) {
        for (let i = 0; i < terrainPoints.length - 1; i++) {
          const p1 = terrainPoints[i];
          const p2 = terrainPoints[i + 1];
          if (x >= p1.x && x <= p2.x) {
            const t = (x - p1.x) / (p2.x - p1.x);
            return p1.y + (p2.y - p1.y) * t;
          }
        }
        return GROUND_Y;
      }

      // Grass patches scattered across the ground
      const grassPatches = [];
      for (let i = 0; i < 65; i++) {
        const baseX = -200 + rand() * (WORLD_WIDTH + 400);
        const baseY = getGroundY(baseX) + (rand() * 26 - 2);
        const bladeCount = 4 + Math.floor(rand() * 5);
        const blades = [];
        for (let j = 0; j < bladeCount; j++) {
          blades.push({
            offsetX: (j - bladeCount / 2) * (3 + rand() * 3.5),
            height: 11 + rand() * 17,
            baseAngle: (rand() - 0.5) * 0.35,
            hueShift: rand() * 16 - 8,
            thickness: 1.5 + rand() * 1.4
          });
        }
        grassPatches.push({ x: baseX, y: baseY, blades, phase: rand() * Math.PI * 2 });
      }
      // Sort back-to-front
      grassPatches.sort((a, b) => a.y - b.y);

      // Small rocks & stones
      const rocks = [];
      for (let i = 0; i < 42; i++) {
        const x = -220 + rand() * (WORLD_WIDTH + 440);
        const y = getGroundY(x) + 4 + rand() * 140;
        const size = 4 + rand() * 12;
        const squash = 0.45 + rand() * 0.25;
        const shade = Math.floor(42 + rand() * 34);
        rocks.push({
          x, y, size, squash,
          shade,
          highlight: shade + 24,
          rot: (rand() - 0.5) * 0.3
        });
      }
      rocks.sort((a, b) => a.y - b.y);

      // Faint ambient sky particles / embers
      const skyParticles = [];
      for (let i = 0; i < 38; i++) {
        skyParticles.push({
          x: -200 + rand() * (WORLD_WIDTH + 400),
          y: -150 + rand() * (GROUND_Y + 100),
          r: 0.8 + rand() * 1.9,
          speedY: -8 - rand() * 16,
          speedX: (rand() - 0.5) * 8,
          alpha: 0.1 + rand() * 0.35,
          phase: rand() * Math.PI * 2,
          isRed: rand() > 0.45
        });
      }

      // Wind dust & debris leaves
      const windParticles = [];
      for (let i = 0; i < 24; i++) {
        const isLeaf = i < 7;
        windParticles.push({
          x: rand() * WORLD_WIDTH,
          y: GROUND_Y - 10 - rand() * 360,
          vx: 0,
          vy: 0,
          size: isLeaf ? 3.5 + rand() * 3 : 1.2 + rand() * 1.8,
          isLeaf,
          rot: rand() * Math.PI * 2,
          vRot: (rand() - 0.5) * 4,
          alpha: 0,
          phase: rand() * Math.PI * 2
        });
      }

      // Subtle fog layers
      const fogBands = [];
      for (let i = 0; i < 5; i++) {
        fogBands.push({
          x: rand() * WORLD_WIDTH,
          y: GROUND_Y - 260 + i * 55,
          width: 750 + rand() * 650,
          height: 120 + rand() * 90,
          speed: 10 + rand() * 14,
          alpha: 0.06 + rand() * 0.05
        });
      }

      // ==========================================
      // 4. ENVIRONMENTAL WIND SYSTEM
      // ==========================================
      const wind = {
        strength: 0,
        targetStrength: 0,
        gustTimer: 3 + rand() * 5,
        gustActive: false,
        gustDuration: 0,

        update(dt) {
          this.gustTimer -= dt;
          if (!this.gustActive && this.gustTimer <= 0) {
            this.gustActive = true;
            this.gustDuration = 2.8 + rand() * 3.8;
            this.targetStrength = 0.55 + rand() * 0.45;
          } else if (this.gustActive) {
            this.gustDuration -= dt;
            if (this.gustDuration <= 0) {
              this.gustActive = false;
              this.targetStrength = 0.05 + rand() * 0.08;
              this.gustTimer = 4.5 + rand() * 7.5;
            }
          }
          const lerpRate = this.gustActive ? 1.8 : 0.9;
          this.strength += (this.targetStrength - this.strength) * (1 - Math.exp(-lerpRate * dt));
        }
      };

      // ==========================================
      // 5. FLOATING PROTESTER (drifts right to left)
      // ==========================================
      const protester = {
        opacity: 0.35,   // 0 = invisible, 1 = solid
        height: 600,     // size in world units
        speed: 110,      // world units per second
        centerY: WORLD_HEIGHT * 0.43,
        x: null,
        image: new Image(),

        update(dt) {
          // Visible world width at the current screen size and zoom
          const scale = Math.max(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT) * camera.zoom;
          const halfView = viewW / scale / 2;
          const halfSelf = this.height / 3; // image is 2:3
          const rightEdge = WORLD_WIDTH / 2 + halfView + halfSelf;
          const leftEdge = WORLD_WIDTH / 2 - halfView - halfSelf;

          if (this.x === null) this.x = rightEdge - halfSelf * 2; // visible at start
          this.x -= this.speed * dt;
          if (this.x < leftEdge) this.x = rightEdge;
        }
      };
      protester.image.src = 'data:image/webp;base64,UklGRuaWAABXRUJQVlA4WAoAAAAQAAAA3wEAzwIAQUxQSNg2AAAB8Idt27I5zfbtx3HNTNzdgQRJgrt7CRagUJziDsWtFIpbobi7u7tDsOAUTQghJIEYxHXkPo79j0xm7uua87qvk/d9v2+JiAnA/zEsTdQmy58W0qiWN2muLi2I/1JGbWrSuDYqS6MlSlWrtu07de/Vd+Dyg1cevupqq606fNWVaqKXqKqIoAW26tK7/8Dlhqy00spDV1t9jdXXXGvt9TbccOPNt95u5912/9s+Bx5y1AmnnHr6ORdefMU1N9xy+31PPPvCy6+98+EnX3w9ZtyEX6dM+2PW7NmzZ/4+47dzVCJXE0VVk6SquqZVuw4dOnTo2KXf0LXX22Cjjbf8y3Yjtt9x5O77HHTEsSedft4VV197/U233v7As+98NXb8L5OmTJs2bcas2XNmz5k7b/7ChYsW19aXnJn+rgckZgm67HzUudff+cBjz7z82utvvPXOu+99MPqLr//3v6+/HTNp1oKFi5csqS+ZOzPv7rbMUuPWZG9iyX/qH7vOWsSMurs1WmrcGvWyM7POnwdBI5ag6mk2lEolK6s3l2F2Th4SuWqe9RLz3Dl1lchV9SQt56YNi1y4P/+GRy0Irs696avGLcX59JybEb3+lXu/rxa7zsq/1WPXGbn3xxqx66T8WzN2HcN8j2GHeu6tFbv2K9H/3Ppbfd7NXDd2jVySd7M3il3bLcy7eVvErk3n5N2Cv8Su9X7Pu8UjY9dqv+Vd7Z6xa8UJ+UZv2D92LTc27+yQuCUY8F3e8YjY1ecrWs4dFbt6fJJ7x8aurh/82dXxrT+72ryQe8fFruSRP7cA3Jl7x0YuwY05Zzw+el31J5fi0pxz/iN6XfCn19n0P7lO+9PrhNw7IVOytKosHU+OqZBENVFFk0UTFYkhh1dAoomiUWnbuWf/QYP69erSRtGoJiqx42Bjzp2cliQCANX9Nvrrydc+OerT78aNH//j95+//dTNZ+25Vg8FAFGJGvuX6JWLJgKg45oHXPX25FqWccH41648aM2OAFQlXuxZX7FIAgB9/3bz6Fls1JrtXHrmRzfu1h2ASqzYrbZCUQWwwr73/kKSbubOMrqZOUl+d8WmrQCVOLHj4kpEFEC3fR6aRNLNnKm6Gcn5rx7aBVCJEVvPrzwkAbDa+d+TdDNm0ozk58f2BBKJD5vMybuTmqeA/OX+30k3Z3bdnPziyA6ARof1/si7U5ojAmzxdD1pxqybk++NVKhEhjWn5pvx1KaJAps9spA0Z0s0Z939QwGNC8Mm55s3Q4FB1y0gzdlSjZx4RDU0Kqz0c96d3ARR1Bw1liw5W7Ab+dBy0Jiw3Ni8O3FZCqzxAmnOFm7k11tDJBYI+n6ddycsQ1Fz3G90YwCNs48DNBr0/IyWb/9oRAQrPEoaw2i0y9tCY0HXjyoCBfYaSzeG0shHekMjQadReXciFIr2l9XSGFA3vrciNA60fyvfjCdDFcs9RRrDavxiDWgUaP1y3p2OaqzxOc0Z2hK/XwNJDKh6Ou/OFmzyA40BNn6zOjQC4KG8Ox+b/cwSg1zi/1aGFj0Ad+fdWUPHsMRAl/jRCtCiJ7g139xHfUVjsEt8pze08F2fb3TSGfASn+sKKXpX5RzdGXI33lEtUvAuybvQu/m50EKnOIdeZOhedyC02J1WcOicsh600J1QdGh8t4tIkTum8NB4EVQK3OFOLzjuc7eBFriDS4WHxtHdRYrb/vXFh8bzocVtjyUFyP33DaGFbceFBYjGF9uKFLVt5xch9/r9oUVty7lFiM7Pe4oUtE1nFyI6z4YWtI1mFSPj+CHQYrb+zGJE58WQYrZO8HzZ1qjnlnHiitBCtuYfWfPGm+HW9FKpVLJG3VlBOi+AFLJVZzTLl2mNl5ZpZubuzL41LJk3c/pvE3/+cezYH3/8amp+GccMghSxodNKjZuZL83US/W1i+fPLTVt7meffPz+m6+/+uLzLzz3+L03/ufi8/915uknH3PY/rvtsM3mG601dPCgAX179+jRo0f3dnfS8orux0OLl6D3j2x2w5IF82bP+HXc11+OfueNl5968L777r39uivOOfmEYw/df++9dtt+2y03W3/Dj+nLMt7asWP7tq2qqxNVQcqDxtJzyzi6G6RwAdj76Wcfvu3aS8899djD/r7//nv/dadtN15rtZWX6925betqRfmfojXlIjRZVDVpqi5TRCTBv+jMb2/YD1rEIIpURbTRpImqiSbPNu1SSaSJSFHR/ztajhmfqEYRF0BENWmqLi3LRFkF8mQzoMik4nBz5rhz2lrQAgYRZF6Ax5p2eUYE7V6h5Rmd50GKWEsU4JGmXZkRxYgF9FwzftoVEkseatrVkEyI3kljrjtrd4fGkgeadl02FKv8knc03qkSS+5v2o3ZEBxrztwbuxw0kjzUAtDqaVre0Rv2iyX6SPYUa02h557xgQQSRx5u2nUZOcGdue+cMBgaYa7OgqDmKVol0LB3lLkmG8v/WAnQeTUkTin+soBeARjf7QiJL//NguA0ZyXonL4mNIo81LTLoOlB76NVAnQ7Mr44z82AoOen9IrAeBtEoss/M6BYa1rFMLoL4ssZmdh1SYXgnL42NIY82LTTMnGCOyuE+r2iiDzQtJMycSErBDrPiDDHZUBwI61CMN4liCzkkekJkkcriFEdIBHkwaYdloV2r1QMzh8HQaOK0w/KQoe3Kojpa0SX0r5ZGPAtvWJYsEV0qd89NZHqq81ZMZR2QxJZFu+YmmLfxawY6NxfYsgDTZq/dVqCrqNorCAOQATBvU2avUlaipGL3CsH45MdIalJwYPqHU36fYO0BJfSWDm68zJNSxWiUuQEuLlJ09ZKSVD1VEVB5+wNoakIGpUCh/4HfE5vwuThqXUdXVnQeBEkDcFmVz982wFtIUVN9PAfnE10TlgptQHf0ysLf7EVpHwqR80k6Te3FylmguPr6d6kn5ZPbbmxlQa/6ZuCYvcFLFmJdji0kCnWmsoSm2ocOxCSUt9vKo4Jg8sn0vtLlkiW+HZ7CKSIXUljM37on1rn92kVxs/Lp4BzaSTpnL2BVglEBYCISEESdHjfm/Vdn9Sqn6k4vu1dNsWKvzRG5xFoXFUAQLUQKQZPpDfny54pQXB9xfFGm7IJLqBzGXdsduYtD9x8eG8A7fr0aw+I6NJFZ9O5zfu0e1qKY5xeWdwEQXkVQ36iNUYumM+lR++61Y2f/DR+9KVD0bgUnANKbKbx427pbTansnCeAC2T4AIam2olM+fC+Wx0wr6dtjntvBPXQcE5l96s0V3TEnQb7VZBOBeNKJdg8Dh6E9y5tJFm7mZc8HUtyT/OrJHiIpAHaJmD4AJ6RfFNP0i5zqCzjO5s1EmaGRsOhxSYrp+W4b3OqSmGjadXDsY7pEyC3l/QytFENydZ4uc9IEVFse4f9Ga91i41CE4x80rB2bAfFGVVHF9yZtEX7wwtLke4s1nP1GRAur5EqxSM3/Qtk6D7h7Rs8OzCIiL30Jr3eJIeBKt+Sa8YzoOgrIp965hN410CKSRShZ7fluNRlfSgGPEHvSJwjl0BWhaRNs/TsvJMdTFRIDmz3r15zwGansjy4yoE839AUVbFDgvcs/Jiq0KiqNntuSVsvnPOaW2gqSk2nVUReImPdxApi6D6YRqz8kIhEaz/TB3L/fwwSHp711YGfLMfBGVVrDeDnpnHqoqHKP42lTQvizu/WQ2S2pl0VoD2dD8Iyiu4kM7M3IziodhxJkvOMnsDn20HSUdwNS3/jO92h6K8gt5f0bLiPB+KgqlY/juWWH63ut2hqQjk7srgHoiUSbFvgzM7RxYPwVUsMU3jPZCUap6sDF5pjzIJ9F5aVpy1IwuHYqWJ7il93xuSTqc36JXAl73LN+CHLP2+dgE5xZ2pOuesDU2n54eVgHPcCtDyKEYspmdn3ABIsRC0fYuW1tz10+o1ujIYP7h8Z9CZVeMbbYqGYuO59LSmr5pWz48qg7HLQcojuI+WoWsgKBpn0pmu8dPOkHS6jqoEjP/rUyZB67czRD8CWjBQ9QQttVshSKfdS7RK4N3OZev1dXacC7YpGorlxtBTcp4ETQWQ+yqDx6rLpFhxAj07f6xXPEYuSc34aCtIKoLL6JXAHSizYthvWZqxTtEQXEJjys4F20JTURxh9ArgCkjZfs3SlFULhqDdm+nReA0kpfVneO457XBouVackKVfhhQMxSq/0tPzDztD0hC0fY6l/Ju+frkEPb6iZWf8oMIxsjYDzqmrQ9OAYJsZ9JwzvtMRUq6ql7Nj/LE/pFAIzqEzA4tHpATBIXPc8839HAjKLLghS1/1LBaC5BFaFhp2S03kIVquOX8YCi2X4ginZ+aVNkWj+6fZqB2RFgTX5p2dI4Lyrft7hu5GsVSsNJmehUmrZODKfHMu2BZaNkGbl2iZuQxaMLZdkAXjszWQ1C7Mu9mbpQDFoeaeDfcjC8dRdKbvPBmKlBX/zLuZG6ch6DqalgnnvI0Lx0W09JyLt8jCyfR8+32DNKA4tMEz8mP/giG4JxPesHsWjvWcm7p2KiId36ZlwfhqK0iRELR5Iws0XpCFg0v0XPt1tVSg2HGheyb+C0Gx6PMNPRMPCCS1fepybvLwdCB6Oy09Z/3e0EKhWG1KRl6uycAetTk3aWhaWGUCPQOTVykc2ywIx25Lcm7iKilBcbRZasZXW0MKxr7GLBof0wyMXJx3K6cl2uYJWlrO06EoGMfRs3EZBKnttKjCgWL4BHo6xt+GF49zsuGlPaDp7bAw5yYMSQ2Kw+rdU7pFBMVScDUtA+bf94akt+2CnBu/AiQtkZqnaGk452wOLRYCuT8bvAiC9Laal3M/D04Pih0X0VMwPl4tKBqtX85CiROGQDOw+ZycG79CBgQd3qOVz7l4Z2jh6PRRBoyL94cgAxvPzLlxy2UAgivTML7XAVI4en9HT8s5+2AosrDujJz7cVAWEhzgnsZFEBRMxZCJqTm/2RqCTKwxJefGDsiCYtuF9HI5S3+DFo/1Z6blXLgNEmRj5V9ybky/bGw0O40FmxWR7Ren99tg1YwMGJNzP/TNxvApafyxZvFIcIAzZeevg5ENQa+vaDlm/L5PNgaNT2Pq0OKhOJ2W2uQVMtPt0wpI0PMbWvl+Xal4CK7JwC/LZabTBxVRl0/SmFw8BPJIasafBkAy0v6tXHP+kJEO76fx29AC0uadDPzQNzNtX62I2r2dxoy1CkiPrzPwUefMtHo+58b2zUab19OYt2nhUKw8iZ7aszWZqXoy58b1y0brV9JYMqKAbDk/Aw9qVgR3VUQ1L6TRsGsB2buUgTuRVcFVOfdT/2xUPVk+kvsVkOPoTO0mSEYUF+Zdv2wkD6fgPKyAXEhL75oM/ZOeaz/2zobcl8rxhUNwexauyNAJOTe2ZzZwVwrGs4uGoOrZLFwKzUiCwyqj21O5onh0HZ2F8zK0jzPXfswEBLekciukWChWnkBP79TMKP5SXzL3vDL7sVdGbkjlMYUUjM3mpkc/ODOCvmNJ0pZ295xwd1vajd92zMh/U3mnXeHYyzwtZ/3fMgPB5i9MruWy3UolM3cPgzfXzEqlkplz2Q2Tj4IgE5em8lX3wnEWjaktHJEdAMmQLfc+9cp7Xv12yvwSm2iNu7u3EDdn2RsWzvj+3afuvuzYHQcjm4oLUnCOGwAtFJB7sjBrgywpGk86DRi+yR4n/PeRd8ZOm1vLIHrdogXz58+fN2/u7Jm/T/913Ffvv/zYbRcdvesma6zQpQaNSlbOo6cwZWixELR9OwvTV88SRJcWLDvpPnitv+x/0r+vuvPF0d9PmDRpTotw/u/fR+21/eYbrr/u2mutucaqQ1ceMqhXxyo0WVRVkZVzU5m9QdHo+0MWJq+cqWWKqGqSqKCJSdvu/Qb1P3QhPXvGi1FeUU0SVRVBlhVnp1I7olgoVptGT2/CCi2hiSLauKDR1We0jMu0SpsrImihirNS8X2RFIstF2Thx4EtqqkiolW6/u8t4xoIgqk4NQUaT4IWi71KWfi2DyQISyvWmdoybgnLielcASkWZ9CZtvGz7uGQKh0+sWXcI5CAHJ/OQ4AUCMFNtAx82DkQogpgsxkt435oIuE4Np3XWhUJQfJsJt5uHwJNBEAy+OjRxhZofKEVAFGVMByVzkedi0W3zzPxYuuWJqoCoOvmpz49mS113iOHrN0NAFQlAIel832/IqFY+Td6Bh5PWpRoAgD9973jq4Uk3VoI6b9/fu/R67QFIIm0tL87vWzOKatBi8SWizJxN1qOqAJI1jj+8Qkk6eZsseYkOff9i7bvDUBUWtSeDaks3KZY/N2ZvvNaCFqmJgCS1c94exZJL5mzZbuZkawde//ePQCoSsvZrT4VO6BYnE3PwqUtQ1SAqg3OenMeSTdnGN2MJMfcvGMXACotZWRtCnSeUiQEN9CycBY0e6oAlj/2jfkkzZwhdSs5WfflRWsCUGkZO6divAJSGAT6RDaOz5wogM5/vX8KSTNngM1Izn5qv66AanjuLhSdPsiA0w7OmCQAVr/gKyPNnKF2M5JfntgDUM3eyLp0nksgRUGx/Dh6Bpb8NVOiQPu/PjaHpDnD7kbyuzOWB1TC8mH7IrH+zEzM3y5DokDHo0eXSDNnDpqREy4eCKhka5eUxvYrErvUZWLOlpmRBOhxzBckzZmXZuT4M/sAGgznjNWhxeFoZtA5c6OMSAK0P/Yb0syZp2bkN0e0gUiGdqtPZ8lWReJCWhamr50NBdoc8Anpxtw1I9/cCVAJg3OP4iC4Oxu/Ds+CKLDL26QZc9mctXcMAiQruzekQeeRhUHQ+o1sTBiSniTA+o87acxtI8fuDWgIjBcUiO7fZsH4XX9ISgr0uHwWacxzN9bf3gcqIbgDUhAUK/xGz8LnPVNSRau/f0OaM+eN/GQrQAPwrEKKwjpzs/Fep1REgU1fIs2Z/26c/c/W0Jb3fofisFN9Nl5tk4YCA/4zn26sDI18ehhEUtulLhXnd/2KQoKj6MzCs9XlEwUOGkOas1J058QDAW1hvw2DFgPFhbRMPCplU2DIvaQ5K0ljw2UdkKS0W31KszcsCoI7MvIgyiyKqmMm0I0VppEvrwRN569pLdmhIAiqX8rIPZCyKLDGM6Sx8nTjmC0hksYeDSn5gYWh08cZubYsomhzyhS6syItccYhgKawZykVOs8uDH2/z8gF0OYpsMFrpLFSNTZc0gZavr1SMl4PKQSKlSfRM+A8u3miaHfmTJqzcnXy4Z7Qsu1taT0ESDHYeHZGTmqWApu8TRorWje+tRK0XPt5Wq/WFIW/1mfk8GaIouNF82jOStf4/VZQKc/+qX3WpSgcRmf67qW9m6bAJu+RxgrY+Md+ECnLAUzHOa5/UTg1G6wb2RRRdDx3Fs1ZEZe4+BRAy3Ew03VOHw4tBpfTMrFkRBMSYMtRpLFSdvKKVtAyHE5PacGmxQC4PyMLt16GCnpcMY/mrJzd+WAvaPOOSs32LQSCmlczMm+zxhJgxy9JY0XtxlErImnWcSnReEZB6PJZRmau24ig33WLac5Ku8RvN0DSnBPTu7wgDPqJnonpqzWCXb4ljRV4iRO2hUrTTk7vFkgBUKwxLSNThi6lJy+iOSty4x8HANKk09N7WCBFYLO5GZk4GKrYfglLrNSNtf9MIE05O72XWxWDHZdk5JfloSpn0Fi5O3lbByRNODe9z7oVgQT7eiaM3/WSpBpbL6ZXbnTjMz2RNCa4hJbWuEFFQHEknZl4vx2A1nvOrejoxreWhy7jmrScvw6HFoHTsvIsWq11+tvznBV+iZ8PhzR2Y3ozNygCgotpWXC+ecSbs0lWfCxxdE8Ilr4tvUXbFoObskE2kDRzVvxu3BEJIMDd6TXsUQAE8mBW6OYsgs7560KXkofSInlIIah+NjNF0fgKJFkqeSI15wmFoPVrBcv5w/aAiqDqmQz8qxC0H1Ww6Fxy6wpAItXPp2a8ohB0Gl206OT407oDrV7OwI2QAtDt88JFN/Lj3RVZuA+Qyq/n/4oXac66x0e+T0/tmaQI9P2+iJFGLljMtI2j2hWBgT8WM7oxfePnXSo/xeCf6YWM9Cx816MIrDy5sGXQ+VPfIjD0t5jxy3LQym9Y1Ph1xT+7pg3/s+uPNYrA0F9jxsx1isBKk2LG7PWKwPLj/9wS9P2eFi9mrVMEun8RM6YPLQKdPowZk1coAm1fjxnj+0Eqv6qn44Xxu+6VH4A7YsbHHQqA4oKAmVd8r1YXgiPogXJnpW+8H4Vg+1p6iNzIsVMqvv9CUQBWmRIiN3Lq+QMfpFV4ZxcBQfsPacExcu6tKwP3Vnjk4UUAgtuC40Z/clMg0TsrO2f9LoVAcaR7C3BPoUSO+btCVHBD3nhwZq5TENabSc+Ym7H85lx4ZX9AAcXFeUMPi/GHfpACIOj4gVuG3K1EctHiMrmRr20EqGCpU+i5UlpMelhea1UIoDiXnhU3I8naTy7b7Kh6L4Mb+b+DaqCCpRUHOT0/nJN2v4e0oNwAQTFYeYp7BtxKRpIz3r1wo9ZA8gKtWSVy2jldAEXjiu0X5Ynx81Y4bR4tHM5DoIUAggtYSsfdzEly3ifX7bNyNQCtwoaz3JtmztrbVgESQRNW/y1fnq0GRnxD80A4f1+1MEjPd2nmZXE3KxmXXjTmiWNXaw0AiQqgOJvWFDfynW2BRNBEQa8vaXnyX2iCQc+RFgbjqHaQYgDB8s+TdFva3d2WyWVOee+mozfuBgCaqGBpkbbP0ZbhRn57SGuIosmCmufzxHkUEijaXLyEpXKYt4ArISiKgjbHjJ7Pci75fczbd5647cAaAJBEBU1UrPQTbSkvkb/+qzugaK7gPzninLcxFFBglwk0bx5pni1n3W7QwgAB2m5w5H/uf+XzseMnTBg/5quP33j81ov+sdemK3URLK2qguYqtpnBEt3IWVcPBhJBsxUHGnPk2z4QACIY/ippzfDSR1NJs2z9vFyRgCiW1nZde/Tq1bNrhzYJlq1JooKyKv46n0bOv28NIBGUUbH6NHpeGJ+qbgRI0P4/DbQmlfhg++E3zSDNPDPG+0RQKEVVBU0WTVRVBCkq9vyF02/bCBBFWQVt3qDlhfMMCBpX4JAZNF+W8bPeAIZd/CNJ82y4142EFotGpcnIomLwPqsCoii34AJ6TjjnbApdBkSx3nukNVbib2tDVYC+J4xuIM08A8ZR7SEFJPsKQBTlV2w7n54Pxk+6QpYFKLpc20BbyjhreyQAVIF2uz42i6R5am6HQhEDNVGkKeg6mpYXV0HQZAX2mUQzL3H6SCRoVBTAqmd/ZaSXzNMwju4sEgVSF1xGzwXnkp2hTYMIhj1HkuO2RIJliwLoOPKuX0jSzL1MbktGQhFDFVvNo+eB8fNekGYAitb/GDv3uaFQNFlUAfTf844fSyRZMvfmWYk3iCKKCjq+S8uHayFovgK9h1VB0WxRAdBjxIWv/+Yk6ba0N25WIh/tLBJHIDiHngPO2l2gZYAoAEVZNVEA1cuNvOT1yfVs9uzz20IQSRWbzqaHz/hdn/IAooKyiyoASL+tjrrk/je/nDi3tr6+bsnsn964eE1AEEsFnT+g5cFDImiJokmCRqs79V91w0033WSDYb2rARXEU8HVOeD0I6EtYmkRTVTQZFXEVMWedfTwzVyvBTUuoqpJkqiKIK4qhk0Mn/GrXpAWFnEFHd6mhe8+jXcArg+f8xQoor3icGPgnYu2i3ubzKSHzThmYMwT9PuGFroXqiExr+aF8N0AQcQXXBc65ynQmKc4kR40p+0b+/aop4dt/laxb6v5oZu6euzbcFbofhoc+9b+I3Tjo98Gs0P367C4l2Cn2tDNXD/2HU5n2Gp3i3uKy2hBo/OEqCdIngyd8TpI1Ov2WfjeaA2Jd4o1p9LD5pwwJO7tXh++JTtDY95pdAbeeWrME9xEC53xDsR7QdWzeTCqIyTedf04D35eARrv+nwbPuf0VWNety88ByYNiXeQ5FEGz/hqK0i0U+xR5xY2Nz8IingvNdeQ5gEz8p5WIjEPbS+cS3q4WH9bZwhivgBbPTqTwa59fXeFIO4LIBt+Rg9T6bQaQBD9FbiHFiLnwk1RJYj/Iq2eC1XdbqL4MwAd3gkVD8afBL2+CBOdp/xZMPCHYJ3354Bi8Hh6kIxXQf4cGDY5WHf+WbDuH8F6QiF/Cmy9MFivtvpzQHaqC9Y7bf8cwP7uDNT/uv4ZIGj3HC1M9PpToX8GXEpnqDh/D2jsUxy+xINF54TVoXFPsckMOsNtfLWzSMwTdHuPxpAbL4BKvBPVq2gMunPeNtB4p9hxgXvYaHy7o0isE+n2AY2ht9Kx0GiHf9IYfOdPQ6BxTjF0Ej18NF4jEudErqMzB91/Xxca4xQbz/RcoPGeKolwIjWP0piL7vO2hMY3xYgF7vlA56M1IrFNpOYJGvPCF/wFGtsU2y90zwsaH6sWiWuCmsdpzE3n3M2gcU2x8Wx6ftB4o0hcE1xHZ446J68CjWmKIT/T8oTO8yAxTXCKO3PV+HUfaDwTdB5Fyxd6wwExTbH9QnrOGJ+ohkQzkVtozFnn7+tCY5lixQn0vKHxfEg8O4HOHPq4KySOCdq8QMsf54JtoXFMsfY0ev7QeTkklp1CZw4bv+wJiWGCNq/S8ois3wMawxTr/kHPJeNtkDh2Kp059W0/SPwStH6Jlk/O2t2g8UuxxjR6PtF4DSSGHefO3Pq8GyR2iVQ9Qcsr58JtoLFLsdIv9Lyi8QJI/Nq3lGuvt4NELsE1NOa2c8pa0Lgl6PxBntH96Nil2GAWPceM9wti1wl05tqY/pCYJUiepOWZs3YXaMxSLDeOnmc0/gcSt3ZaknujOkKi1jl05rpz+prQeCVInqDlG90PjVsDvs89492QeKXYfhE9977tCYlYF9KZ884lI6CxStDmVVre0XkBJFYpVppIzz3jizWQaLXTkgrAOXElaLQ6m84KoGHPWCVIHqPlH43XQ2JVn+/pFcGnXSBRSrHlgorAOXsDaKQ6mc5K0P3oSCVyF60iMN4lEqMEXT6qEJyfdYdEKMVqv9ErhHlbQKPUHvUVAo1nRaqz6awUnqqCRCeBPECrGMYNilKdPq4YnIt3gEYnxUq/0isEOs+MUjvWVg7GJ6sh8elkOitF548DoZFJgDtoFcSS7SJU+3crCBrPiU6K5X+iVxIv1EBi0xbzKovxy8enA6yScNaOhMamf9JYQTovhMQl4LbKwvh8FSQmCVq9Vlk4f14eGpf6fEevLOp3ikuKDf6oLGg8Pzbt0VBxvNYKEpVOpLPCmLRSVBJcR6ssnHW7QuORoOaFQJQWB4PGCyAxqfvnQXDOvmsBPRgv1kCikWKVyfQg/H7QmGA4J68MjUhbzA/EnO1eoQWCtAOi0n4Wig1uC4fxOkhEOpfOIMxd42x6OEZ1gMQi4B5aIFbbj8F0TlsDGokErd8Ixcyhmy2mB4Juf49GioFj6GGYssKKU8NhvB4SjTacHYpxfXt+RwvHxx0hsehvpTAYP+/W+rVwOGetBY1FJ9MZhtfb445w0P3QWCS4hhaIJ1vh3wEx3gKJQgJ9LBiPVONAY0A+6AiJQx1GBeOBKmw9nx4K5+9rQ2OQYrmf6IG4WzB8cjjofngsWn92MO4Een9JC4bxNkgc2r0hGHcANS8H5cuukCh0Gp2BuB2C2wLiXLgFNArdRAvFTUhwFj0YdJ4cgwTJi+G4AQn2bqAHw/hIAolA3b8Ox3+RYJNZQflhQARSrDiFHopLkGDI+IA4F24LjUCbLAjHBUjQ9UNaMGg8Iwrt7Qyk859QJA+F5ckEEn/OoAfjJKjiQno4nD8OjD+Cm2nBOG6pw5wekLpdoZFHUPNSQI5aasTCgNB4SQTq9XUo3HnwUsMmheXl1pC4oxg6hR4I+gFQQacPaSGZtAo09my3OBylPZeSh0NClvaOPQmOojMU9SOhUFweFOONkLijOJ8WjCUjGjnKPShfdodEHcFtAVm0dSMjFtLD4Zy/BTTmCFq9EpAFWzQybGJI6Dwt9vT8OiDzN4NC0P0TWkCMT1RDIo5i+BR6MOZu3Ej1M0Fxjlsu8oxYHJBZ60IBwX+CQq/bAxp1DqUzGH+suZTiMGNIjVdBos6/aeGYtmpjW8+jB+XdtpBoI5B7QzJxpcZWmhgU55Th0IjT5p2Q/Lz8UoIuHwemtF/U6fldSMb0hyyVPEoLCI1XQ6KNYthUeiiM/+u5FASXh+b9jpBYk2CbxSH5uFMjimMYVOfMdaDx5u90huPN1svYaQk9IHQ/Ot4o/k0LyEvVy1jtt7AYHxRIpAHuC8ozSSOCHp/SwvJtn1gjaP12UB7BMqqeCotz4TbQWNPru6Dcj8YF14SFzn/GGsXq0+kBuQvSiOJ4elCMTyaQSLNDbVDuaMJ2i+lhGTcw2hzKgBpvb8Iqv4bFWbcDNNKcQwvJTcsQdPuMFhIaL4ZEGcFtYbkSuoyq54LzdltIhBEkz4fl4mVAcF1gnFNXhUaZzp+G5d/LUpxID0xpnyijWGkyPRzO05qySx09JDReA4kymy8KyzFNWXNGcN5rB4kx+9GDctiyBL2+pgXFOXMtaIw5h8ZgOnnAsoCqZwND53ExRnBvWEp7NkFwZWiMDyoktghq3gpL/c5NUBxJD803vWNM7+/DUjeiSVstogfFOX9LaGxRrDqdHpIl2zZp8ITA0HlyjNliYVgWbt4EQfv3aGExPppAosu+FpZ5GzVJHgzPuP4R5mw6QzJz7SZAcVFoyCUjoJFFcDstKFOHN+0Qp4fFeG5sEVS/HJgJKzRt83nhea4aEll6f0MPiHFMf8iyBMuPD41z3HLQqKJY9ffAfNu7ae3fp4WmdmR02b4uMJ93awqAu0ND40XR5Tg6gzK6Y5MUpwbozdaQuHIlLSyj2jYpwS519LA4f18TGlEEeCg0r9c0SbH6tNDQeXRkaf9uaJ5PmiTo/iUtMMb7FBJPFIPG0cPyMJpR9XSAvukTV9abGZo7IWiq4IrgOBdsCY0pu9aH5rpmKI6lB4bOU+PKCXSG5TJoM3aqowfG+IQingr+QwvMuc1abXqAxvaHxhKBPhkY5ynNEPT4Hy0wztqdYkrnL4JzDJJmVL0QHBrPg8QSxfK/0QNzUDOguDZEz1ZDoslGC8Li9D2bk+Af9NA4xy8HjSQJ9vXQNIxs3k519ODUjYwoZ9IYltrtoE1TDJsWHBoviyaCm4OzaKvmCLp9QQvPqHaQKCKofik48zZqXvJMeJx/rAGNJN2+CM6sdZoDxZXhoftBkUQxZCI9MNNXK8PhDK/xRkgk2XJBcCavWIZtFtPD82EnSBw5wIPz83JlWOm38DhnbwCNI6fTGZix/SDNELT/gBYaOk+JI4IbaGExftOjWRDcFSDjE4lI/BDoC+H5rEvzFKfRAzRuAKJI5y/D8377cuxURw+Nc8n20PihGDqVHpq32pRj1anhofHsODKiNjwvVzdP0P1zWoCerYFEjwSH0hmap7UcVc8EyPnLYGj0UJxHC86j0jwIrgpSw+5IoofIAwG6D2VQHO4eHBr/C4kdgrajAnQrBGXYbD49QO+1g0SPfmMCdGV5lhsfIOeMtaCRQ7H2THpgnOdDmydo8y4tOHQ/IoLsWB+gM8oBwV0hMt6O2Kk4ls7gnFAWxen0EH3SCRI3BNfRwnN0mXatpwfHOXcDaNyAPB8e8tAyrTkjQHQeEzkEXb8K0QFlEfT6hhYe4wMqUUOxxgx6YJy+d5lqXgyR8/s+0Lixc0OASruVBYJrwrRgy9hxLJ3Bqd2hPIp/0MND56lxQ3A5LTzzNy/XTnX08BifSCARA/JgiGauW66hU0PkHD8IGi8Ebd4M0W/DyiPo+CktRA27x43+P4To5xXKJY+HiMb/QuKFYp2Z9NAYx/SDlAOKSwL1TntIxNitIURf9yjbwe4eHue0NaAR4wwaw/NZl7JtPIcBotuBEUNwe5A+6lAmwYCxtAAZb4LECkGrt4P0VuuytXkjUF91hUSL/uOD9EJVmSC4JUjOhZtDI4Vi7Tn0AD0h5VKcQg8QnadHjF1KQboP5du5jh4g46MJJFacQGeAboOgXEOnBurbPrFCcC0tRNeWTdDhI1qAnAu3gkYJQfJcmC6HlgmC+4NE4xnRouuXYbqwfIpz6WF6JoHECMWKU+ghOjuNfY0eIOfkwdA48ZclIXKeiqR8G80JlO0VJxIcS2eIjktjwJgg0Xg1JEYorqAF6ZDyCVq/TgvTex0h8UFEnwoSS3uWD4I7wuScsRY0QqDr/0LkXDICWjbFqfQQ0f3gGKFYbQY9RPM3TWXHOnqIjHdAYsQu9WGauXYqq0wJ1ZddIRHiH3SGaMrQFASdP6WFyLlgS2h0EFxNC9KkIanIo2Gi88z4IKh6IVBjB6QAxfmBMj5ZBYkOXb4KkvHb3pA0DnB6mH4cGB0UgyfTg/Rl93Q2nR8mZ+0O0MiQYOvFgfq0SxqCFSbQQkTjBRHiMDqD9GHHdNq+F6w320DiguAqWpjeaZcGBHcFyjl9VWhUEFS9FKqXWqWiOC1QpO0bHbp/E6rHJJUEOzXQg2S8ChIVFKtPp4fpTqSiWHV6sN5qC4kLu9aF6hoIUhR0+YIWJOeUYdC4cAKdYboYmo4+FSi6HYgkJgiuoQXq3HSg+E+ojDdDIoJAnw6U86zUjqR7oD7rBIkJnT8J1impbbGAYXLO3RAaDxTDfqMH6tiUBMv9HCg6j4kL29UFivx7am1H0cJkvFclJhxHZ4idpb+mBOCOcH3XGxoNBDfTAlW7fVoJTqKHybn4L/FAUP16sBZukd6OdfQg0fjvmND7+2DN3TgtxbCp4XqlFSQSKNb4nR6omeukJej8KS1Mzl+HQqPBiLpgTR+enj4artL+EeFoOgM1eXBaUFwSKhqvhUSDq2mh+nlABg5xBuu9dpA4gOT5UBm/6wlJbfMF9DA5/1gTGgUUvb6nh2p0h9QEA8eHiu4HRoN15obr9VYZaPM2LVDGWyGRYD9noI1PS2oQ3BGwL7pC4sCFtGDdD0HaCU6nB8o5dyNoDBDcG7DbMrFbPT1MdB4bBQRt3grYtdDUFKtOD5bxAZEoMPDHgF2eAUH3L2nB+qE3tPgpNphND9b5mUieCha9fmQc2M8YauNZGYDi0nAZr4TEgHNooXIen41DGGzju20hhU9wT8gOysYWi+iBcs5YE1r0BO0/DJaztEc2lp8YLNIPK36KQZPowVoyIguC1u/SQmW8S6T4bb4oYPM3zQIEt4Ts2x7QgpfgCDqDNXOdTCiOo4fKuWDTwqe4ghauKcMysl0tPVA0nlz0BFXPhuyXwRkZOiVkDyuk4HX7KlzGMf0hGRB0/YwWrm/6FDzFsCn0cH3RPSP6VLicC7eFFrwdl4TsvQ6ZgODycNF5duE7ms5wvdwqG4qD3INlfKEaUuwuoQXsySQrG82lh8o5ZSi0wInIw0F7ENlU9BtLCxXdDyp2aPtB0O6EZEJQ81rAjLcDUuQG/kwP2E0ZgeCGoH3WrcgpNpsftCuzojiOHiznnA2hRe4ABu1CaFa2W0IPFZ3HF7uzaQy28/TsrDI5YMaHRYqb4J6wHZMVQefRtICN6QspaoJ27wXMaftlRx8ImLN+Z2hRUwz6iR6wup2yAsW/A0bjhZDittHcoC3aKjMJ9jV6wF6sgRS2vSxo8zfOjGL92QFzTlwRWtjOozFgs9fNjKDXd0Fr+GthAx4L29RhGap6iRYsGq8saoIOn4Rt4pDMQHBt2D7sAClkiqFT6SEbOxCSlQTH0MPlnL0OtKDtWB8y45c9s6PYdiE9WHQeUdiOpzNkH3fN0pBfQma8E5AiJriaFrRRHbIj6PghLWRfdC9kAn0icK/UZEkeCJlz4ZbQQtZ5dOCe0exAcV7IaPxXIVOs8is9aA8gwwn2Mgbt5RpIEdtmSeBug2RHsfZsericU1eGFrF/0Bm0q7LV8/uQ0W3/Iia4lRYy55nQ7AiqXqIFzHgTpHAJat4K3dFZguKawH3SCVK0FAN/oQfM6ftn7B/0gDnnbQAtXusvDFzDbhkbWU8PF40nIyle+zDozsV/ydjq04NWz2uhxetftLDN3zRTgh5f0oLlJdZuj6RoCe4O3ewNMlb9XLiMnLgPBAVb0P7D0E1fI1MQ/DdUbqy7cwgExavveAvcb6tkS3EEPUReIj8eASgKWIcP2eABM45fPmubLaAHx42cckZHiKKAC7b4gTQP2Ne9INlafkJwvETOu2kIkKCYCwZeNYc0D9ZHnbIl6PABLShu5MK71gVUUNQVWOfhJWTJA/VG62wBuD8oXiIXP7YhoIoCLwJs83QtaR6kF6oypjgnIObk7Hs2B0RR8BWQrR6eS5bMw/OYZG4fo4eCnHztGoAoir8ogHVvmE7SPDT3QJCxTeYFY8kbhw8ERAVRUFSAlS74gaSZB+WGrAkG/UwLgvG7XoAqIqIK0G3vJ2aRNPNwXATNWutRgaA3XFeTCOKiKoDhp4+aR9LMPQh+atYguDsUJM9EEhkAUQA165z25hyG0Uo8FEnGEpwSDPcFuyGJDYBoAqBm7VNfntbS3EpG/rEaNHPbWcnCQOPkNaDRAYCoAtDB+02htxQ3M5Kc9sz2EGRc0OMr0sw8ADR+0BtJhAAgmij2nOfZczcrmZNkacLDh6wsaIGCdZ6aQ5JWMnNvWTS+2A0aJQDFHvPozKxbo87G537z5Dnb9QIAbQEQYPXjH/2xjo26LdPdlu3ZofHZXtAYIYrd/qAx+z5/4kcPnL3nml0BQBIVtEgFgN5bHX/r2z8vcLb0Et8aBI0PChwyh8YMz37n8XtvvuzE/bZfu38rNKoqaLmiiqWl99rbHXDmf29/+Pm3P/tx4oSfxnz62jOPPXjPjV/Qs0PjR6tBJTIokrOW0Jhd4/WtBcuWJFERtHjRRLFsbdWxV//+fXp2rFEBcBEtQzSO3RIiMUES9LiLdGbqGoiIaqIqgoCKqCaqgqaL6l3ZonH6wYDGAxWsM5ruzNajKoKQS5MVNa9kjMa6K9tDJQ5IAj14Cs2ZsbfaIGxNF3T8IGs08rnhEI0BCqxwv9GYceNnXXKl19eZoxsnHARo4RNF66PHk86sO3/omyOKlSbSs0YaS3csB9FilwCbvkKaswX8tgo0Rzaa3RJo5Ne7ACrFTQXdL5xLd7ZA57xNcmXX2hZBN9ZeNxDQgiYK7P4ZaWyhti+SHDmEzpZp5PcHV0GliCkw9K4SzdlCjafmykkthm7kkxsAiRQtFXQ661fS2GKNV0Bz5AJaSyHN+fsFXQEtVKLAzqNJc7akuyC5Ibi+JdGNHD1SkUhxEmDI3bU0Y0s2Pq2QnBDIwy2KdOOSe1cBtCgp5IAJpLFlG99tkyM1L7Yw0siJh1ZBi5Gi710llpwt7uuuOdLuvRZHN/pDQ6AFSBQbfkoaW7xxXN8c6fRJyyOdHLMjRIqOKHafQnO2fOeEQdDc6PZVCOglzj4SIgVHsddcGkPonLR8jvT4Ngikse4MhRQaxcjZNAZi8pAc6f1DIGhsuCARKTCCtSfRGIpJedJnLD0MdNop0OIi0nUUSwzGL8vlSK8faIGgccHu0OKCc2gMpfGHXpDc6PFNOGicsAq0oCiG/UoPyKedcqTzpwGh8f4qkWIiuJLGgLxUnSOtXw+Je+2u0EIi6D/GQ+I3Q5AbuD8kNL7cGlJEFHuXnAHhsUjyAop/B8W5YAtoERFcQwtHiZOGQHNkm1r3cNB4BaSACFq/GQ4vse4wCHJT0PppNnhIPu0EKR6K/uPoYXAjJx8EQY4KVvyEtGA4564LLSJrzAyDl8hF9w6FIFcFAx8rkeZhoPNgJEVkq0UhMCPnP7gloMhZge7+JknzIBjPgxaRHetanJecnHbHhgAUuStAq7+9VkeWLAi3QorIzvUty81Ifnn2ygAUeSwKVG//6DzSzVvekwopIDvUtSQvkZz5zJ6dAVXktSQA1rv6Z5Ilb2kvVBWSTRe0HDOy4d2ThwNQRZ6LAuh7xOuLSbOW9bQWkhWntBA3J+c8uE0bAIkg70UVqN7oximkm7eg2yEonIJOn9JagBvJr85dDYCqoCIUBTDo5M9ImreY86DFAyJ3tAA3sjTq750BSQSVo6gCHXd/oZY0bxHu+yMpIIq/NZhnys3JuY/vXAOootJUBbD1g3NIM8+c+6zVoQVE0OEZljwzbiWSk65aB0AiqEQlAbDW1b+SNM9Yia+0EikgECz3PGmeBTcjuejNYwcAUEGlKirACmd+VE+aeYZKnL0NBIVU0Onfs0gzT8XdjCS/u3jDVoCqoKJVBTpse/cfJEvm2TDnjN0hKKgCrHfbFJJuZu7NcjczI8mG728e2RmAKipfVQArn/Z+HUkzT8vNyXc2gaKwigArn/zWHDbqZqVlmzkbn/XBRdv2AKAqqIwlEaDtVld+00DSzdzL5G5OcuyxHaAosipA1Wp//+9L30xdzObW/f7DG7edNXKVagCigkpaFUCnbS5+byaXdjMzb6otTZJ/vHxMH0BRcDUBgKquQzbZ69Qrbrn38eeee/bph2+55MS9t1ilew2WVhVU3KIKoO2qB934zuRaltcmP/uP1asBFRRfUVWUWzRRQYUuqgBQPWDzIy59YNT3k2YvKZFudfOmjfvkpVtO3WEAAKigKIuoJomqytKqSZKoiqDCF00Ujbbpsfwam2630047jNh8nVX6dajC0okKCrmgWIpqooJmS6Iq+DNZRFWTpVVVRPD/px5WUDgg6F8AAFBXAZ0BKuAB0AI+USaQRiOiIaEjtInocAoJZW78Z/k0yi5q9rkWsD+r/d97n+9+lxyn3afJ/J/td6/u1PMr6A/83+W/Kj5zf6v1Q/2//U+wT/UP8V/xv8N71P93+53u0/d31Cf1X/efsz7tH/F/c33ef3b1Bf7L/oP//7Znqp/2v/pf//3Jv51/sv/x7Sv/j/db4Yv7L/yv3O9qr//+wB///UA/8HV79oP8T6T/DT8X/hv3M/xHqj+SfR/4T+7/4z/bf33/4fB5/ZeRHqz/u+iX8q+9n6H+8fuj/iv3p++f85/ufCX9h/jP9z+aPwEfkv9D/xv91/bb+4/vF+B/4H/K7Zm2v/i9QX2/+kf6X++/u7/fPg0+k/5Poh9iP+r9yv2Af03+0f6T+5/vh/i/n//cf77x0fuf+//7H+j/Jz7Bv5j/X/+d/j/zL+oP+y/8P+d/1H7q+579J/yP/d/zf+m/ab7Df5n/Xf+H/gv32/0///+qf/+e4b9uf/1/w/hc/Yr/3D27YlS+8GgEZuJov2Tb5svPVbihJeuvtu5bk0w8pVQ8dZDVVVVVVVVVVVVUgZegxw+cfyFcPseEnOoRkdEM1PFDBNtd3d3d3d3d3d3bzyZwTsl9KIbOZ6DXsGaUz/pDqazat0133VzpYMzudPRWThH76yIiIiIiIiIn3xkEuZrQhoZ9D5+DkDEuwWPDEJ7tNii0dVG0Licid9M51J5MAaD48fcOjZQlbp6UVXdaH4z6TYwdt7H5VF9elAz1CYd89tYkBSsNMbu0FFVVVVVVVVCe6XWl+MHWbbcfsL6ZQZIaYyL0qppRdnyz+e2KGqbD4Ibee2KW0+9F631kVCwLCR3Uaetu1FfgjyDTZIn22DB5si7FeYjHs8ls+TB0cMzMzMzMzMnJmMgAgdf0+/iwQIC1FEhbxRxnAqo2bL0fjzYdutt9WHEDm5/UxdmCTpt0vPRrE5dr+6XJRiNgOcUAlEoXj50qt9PW4Y+ujgdIUGZmZmZmZm2gX/jrgnqwmKMhArlFKYYVF98/3FGeM3muC0DMBohzIIZ0FsKP17KQAxz/sN7mrOfAvPsVyvgBWh26TNmNphpHBmZmZmZmZmZMckDq4IX1DwcZJpMjoX0nvv/lfgbWQ1qsQYweGoPZ2l7hIOOZzFlJJm2sDe3AwLigDtKh1tNS9s3AEP/5E6MBJDLAoV2Tm7AuVsz4zMzMzMy4jlB6Wc9gyCRGc5GF6EZ3bkHjrKIqmnNKTtkWtfB45PAr65KQ0TBtWzrW8tNTHiYJ+vAGW4Q/Mqknf5V3q1EEHd2MOt53Oy1HK6r3d3d3d0/xifNmUVgUqj5Pw2/5XzMHRaMRN/aUxfEU6Q64+WH/VG8/yxz5Hf3FGWvOr2TUA3p4+fxbSNBAIWOyVMRsM3ddZzKzrAjT2pOzHfWofJJnJu7u7u7uRytKMcMTJFXPRACYTtCtSXG6Y8UcRahLJQ/gp52dzTvaDT1YdP/+FurDJ70UtV94jwFwlVw1iWX+EcDZFauU+7u7u7ush7gx9838Fhkqnd0+OfhDyJDpMZYPUB8SItrBTfEBOVhG/Pw44S+H/hOcxPmrZ66gwC6FyluioccFnb//////l3FtoxdDSNmBboilep0IAVeKfHmN6aHyLXJ7/t+XMpVfrKAhKz5/WY2hPyyhC3yelJWaS/ijrnQF2MK/zZY6Xd3d3d29ng4raF0E0uk0XjVg/diOdjlDAsK3X9TvRNNGk8MaCqVp8wPnsuiC+FaEo5GWZCpegDF24/bqx4hdHHURMzMzMzF0aQxO+WKuuQQ2X1yVldPcbAZK0VqPlCDe6s46eccnCt+h4g1qn+UipPhYI3SMpOHT+IH/7ANb5O6xVpNDkEJQBCgxkn4B9GQ3LICSJBCZKodFVVVVVRdiXleX3B6W6FlCi/axr7RCXkDkkwuuLScOWvYWXU2CvtnyS6RHQqBUV1NnnN99ePlANk5MTZXkH+xp/R6SPE0x57gqIsRUOJaG1oJ0wMhq9M17N3d3d3dhkaj0RMqciP4nCXOwo8sCKWCSUPL/z4/FQ+rKv3/PaEHc9unjp8ksglnlszvM0SGDV5ZjgbzTU96JkFXRQ5r1oZODDDOvGaUNKaYYbgMzMzMy8ReDbbu0rUaYLwNbuH42BUinZlsYN87zo3jRx/oHAkUWlbHr6oHTISXp4liwODEtGxwCqxPWGGuoIR9nv6eeD5DXDpuSuvyCg1ybyh7Cs4IDaoSb4TFkiIiIiGXscb9lRtqTeHto3v/4CWgmFrKPTXPH6V/INxWtXPUEJKcTNBq4I6z9v2q4hE4yzyAWyD5uTSPksTpnNYB4HS2C+EvWX8F4drMzMzMzMzMzGMM85EykiWeMtvbEj6ykm57Gl5RHZLFVN6Jp2+yJSTtye0DWSBiIiIiIiIiIh6CILsqRlHQa84+CBRIguItugUohDruWSqftY1KMxryNfN1ZmZmZmZmZmZmZlymQn32+CRgcCr8WehjhJAyi+i24UeThk9NxSqMoxdRIBlqgtkREREREREREREQJp/4LK4kR9szkqDTU9raBHeTxalQIWqQ1motfLKtkGRe7u7u7u7u7u7uvmwTfxJxwXvWvcPtQm6r2xPCf7jEsqIUGsiIiIiIiIiIiH0L3MCvQqiNSHUPw5V7h/nbmkUd83tnZmZmZmZmZmZmXIHXvyjI5z7qGvKKrMRR4CWz30LNE/v5yfl71QQLfGTMzMzMzMzMzMqZ+H/K+1f6rCY9wbThJOxZwewZmZmZmZmZmZmM6p4IhQRqPy3jSbD6dix1qdsZmZmZmZmZmZTTRqFwp8KP/NmcI+pBpAmHKMzFVVVVVVVVVVPqMGdRqLjWO7kFFKov3tjOouL4522zMzMzMzMzMy9qJPY0ppT/FTwPvl8U+TujkAIyud/AZmZmZmZmZmY7XbGHpBI9pXZAm0v6kAw7M8L1hGdmZmZmZmZmYw6wMZokX865XxT446mIfdmYn9ZEREREREREPlLjHUlazdk5yOyLaLkJLgEIzEA+iTPYqmZu7u7u7u7u7m/i4ihUgMgknbfpxEQ6orLOd59E6mdPJEREREREQ998+g4y6I8zDnE42BvwlpBRqXdPS51m7u7u7u7u50HU2RH3QB4zhmeR7SKb4TLlfwoGTPjV2uzUwVVVVVVVVUSHrP2vFzA0I1IATtszRTiO7R/an9XX8WzMzMzMzMxiYkj9E0oexpSkV71BD3Qv8IC+R1rKKqqqqqqqh8Qrhb15OTFrXJxF1vZuIQT5Ngm4jMoQn1SOweRERERERD1iqNYu5pNdGuqVtCkt9FV76o2VeauinihsVb14+pru7u7u7u7igIjOjt/tRQu+/eckPTtJgejLffNpfDb6mD3mKKO6Qn+jbeK61Z7k/sB46D8r+pGnH9e84zV69e7It5S6knor7bu7u7u7uvRBmth8dQeBjb7FDfYp5IGXr9pCiL65NIhz3MUZz1KateM0jthXUuh3yfuIaPGrckfgLO2CIiIiIiF7L9hjMT6h8xQhR0o0o/8nz+T1w9vvR9GmBgrw8zMl/xCvvNJjsfO+8qGJOSFkhEd09c85gm6IwGZE/d4tcbzu7u7u7sx0IH0GSjZ550tYk7Q7Xlecg/IiIkxrCTXVWtaAyAqPrhXnQ/40uw1q0GrEQ8gAA/vzQVfkfUcEueG/icFTfqNKsEIpee1Zb8F2vR+ksfc4CmDzSpOUMZvA6e522rCKf9oXWTCaGfUPSlJuMPfeL8rDnxKp9Qx2t3qkIWu8Gcn3iYFlcxkX3kcpWtbVB/NUSvYNPwZ/YtEL6Vfsp0kSzJo8VXJr+hsuJwcyyzPLTViuCKcjTseoPtDEWoJ7nGijzpG9E/qHEpTz22znO1xbleWMT7Jr6hBOfXBEIswsPJarzxGL5MF2xQ02nRO3NqtN1lbFSDQEi4MRSkgR1EyZnsGOvqJTGTAAz5owSO+ZeZgyclMRWl+63ShiHexvPD6S289V9lL0Hodx7KcokweTWn+Ui9gRiR4BT6VW8xLWb69ceOeFw7xBZ1WiUimXI9pCQlfYiYv7PyBQOozMI/sMnH9EfVDKRJrc41BjqxibDn+NlwFdGtKcu9I336cZs6M68eQGyayMQRgLwxTvEmUb8amEYvykY5JYvWaT4sqR6wcVcuyPS1ZROoDw4t7qua4OJgOiO39MR2/xAHce4EVaFlnPdjPOmF5qm+f6m0rDSXuYasOxEPatB3ROlUqULPfWEDFvBB6oOgTic2Q2s3k41E1vIg2kgWkUXxVE6LRxW1AHhmgpPO7dG8C+5YtTbjQ6g0N/6PGdzzX9Rxh1rLLR0g7jV+00DwBX8SC7jsFdJQtPESVwJ9i4I7x2Uq8MqakHhnerztrnI4kSd5AV+ZiEt2sFstJiGkJVmV1rxeFhWKc2nxXA2aRowCGJAcG2U20rhjzylNRa1ZF7NdL5x6f+xMBl/0nf8RjBB6iDDXtM+M7QGkaOtBv9YewHN1sLTjVIy1lLufd0qTEFZoneZXlpsR1gk8hTDEPTUVhD4sdbzk4rHl/4puOxRWkSdHCRa3R6iYJ+WIBqoWAJrUaO20C+qYkpskDMYrPH6KYxvLX6DKNyIqJX9O1ngTwsg8fER2oYKmopNjO4THZ0Cj3j8W878spDHB6JWUBqex82EgkP8Bk/Q4usha05agXLIl2ooroqhWWFZayKJYR2sX05jhVZQ31NHDGfvNeprGc3yU+obNHc0Xt63AJLJK/z2s3OjPeIJOcwWtumFMVwxbDvmj6nMXM8oaJ3AXEqICle0XDSdT9LyPU+hNJKKnBagjzwVG6qlSxvrVoELqkpHTEdR9Regh1/Pd5HLnQwGh2K+fuKl1+2pZWUi8gmvIWSY/trQ3qc0uE4xIk13KAPE/vCUBNiPCAxUL3dPzfY/C2gZZNDkXEvwNH4yPp6GBrtuVvYXFmPeEfabeU5qx7v4vHciAWhsXbpMJpPvzLLnuaYd6wca/w+fgTcz5BLDFRAKJs3rXbT7QC/+C0Lx3N5BrA8SxZjS7XqQFVKNIaBJkZ2g6l/wFEs5pLoUT94idmPDJHrK7Nc+rkTm4F1iqqfZsMPsn9H2gjKIsnN46LfmclK/yxjTBs0ocuEF/3UT/mTM92VA2vtt02hZ9FjDKAymxakUtJth03YIZfun0TWrI1+O3uFgYwq2aEBZARpLgSEdArlw/bwdx6pER0mJGFuhhHO2Bc1z51GZ64Z9Avu9RaRBmGBW+JYpocCL2qhCIZU+CGpK+F7mezAs6IOGvpjk4VwZsngYYKXMuoWMoT5eGleGuG3KqN/lWwS6xQfzJjwr3fKSnH1OL0ZoHI1MKtzIS5M943nCbd0kLiT0vFJVOaEWC0EHvwxOHev/HRnAaqq/93VYVeFbI1v2neGNLXy4z8loHBVCOw8C7fGi/ryUDzwq2YtMoiwXk/c+k2SBA9T67KsdNaRLNB2EVIrqEA2sXuZEn4boO5+EO8YbiPchLbuOSz676OYAPNwn8y705ahSuoamdMbjzqjjjTyg2cUUMT5sLB0x27EVRYE3yxrocZ0X4DGSJZhPtNakSGdjhX/77v8gRbiQRhJOTfns1ZUsp6njev7VkYpKHsX1Wsu8+QT4rS4V34corcyaMo491cL3NJfoeq0ks41BYnxs9YKYxF3uBuM6TmjRoGn1+YW6Rq7PnczKMvFUcrbEMFeFVp5B1aduEcUeAvSG/RvuCf8c2bHh7JWxW+SbWFSFF365aSCMRTN65ysvYP5QSHb4f4ciFmX+tCRxqiLlbMtzSC3I9klf7dTOsAIcm9UelXVHaHXhSH8aNIQ5qRxSiGAPf87twl09GQqffeJiVMOiplURRBQVg2ZmyP5etz1SoWkUeiERDFz6AlbNaJbR43vukE21pN5+mHEwiK19LbHqJnuCLw2MhqMZFkyspsMeh6MbvC3OKQbOH2wwEE9bYD2BI7f9nED4e/N8b9LdHrL09kfSxDiMOFO8yGN1h6lLUQEzL7Fzjf21+Wd9it15kfnMACi6YdXVxH0vYNc044JsNRG3vlxIYXHuOndSLPNRKo7JCc58aP0gS0XHWFuzhn17YH0rDcE8TkqKRwnB530bZPX5nRprvboSADqJuAa5EwD46e4mSvRT94AjFGUDxDtnEOs8FN7++vH0UCCEL6/eDxHRL9h8gwJbTrin6DMDqXWOzUDGIIvtDgpylTVNzM79VnA0ND7E+0/5cWVV0vxNzvMuCEKcieWQ/Z6xA9pOsJEmH2Bv40vVYKYmNTrHwys/FwL6FC4pcKOZKo0lJeS9n0DC/HMU5YX1Q+P8pBFYexSIOCkb5UKF5ijspch1x21wdzOYOCS2DSYOsq1EEi3D13VoaPVV+U+xSEf4fSVB4tD+kpfWJsog6Rrsx+sBgkLJ45kd1FIjUcXaTrfjsKP26XrIsWurA6Ksfi49WfYQzEHf1Nwq4m473xhJuEgJi6fAQC8pWBdtjYYvlA564PsMU/hWJeGsI0KcZJezCEs3wLrxoOOgjB6V7R3XgXyKo/Q/1ndLeQ1iMfwflC04xL6jkkbOzDT+TBcgABdCkTjHaaqQE9c4aVm2n4BzN46z8Xbwtq5lWZItjgcprratmqDsO40KnOR98eMor2phlTbTA5aYSnRRAxE1xD4dFQUQrt/5e2MYHmlt3Vk0MipMlTBTL4lo1aRnkKk6oWrPVnrmN2KIAelleGaJT/a27LXKHrYTuzBXzX8z5N8zAh5ZmOseHBboie9DdaeKQnFUB0MSQKkRZ7teqjeM3KLyQd7mkg/u/XVe8JUbQVbCHORLyW/798FSgaHNpUGMiqVC7knzZndTeN5mecsuthdZrOex6O4KOu+0SpFdItkYaDU8QDwzs0vyxt58OojU1fPXadel1zS/W8XxyOD0nDTOkldSlucpQfjCmPEaCB9p+NphZP3Sd4K2JZBUvoHxRjwt3ercFU0/DqSFvpn/2mO9doOvgrIiT9IpyVZMBE74foCGn6YOHFWT0SvvdCYe9sn6PRqvgvfGh+KM94qXUyseRLvNkw10LTSD31wo6voKDXOfHg9LdzbaXaEYj3fSt2fQfDThSY+zIh7p8UrkajHZrBW/+c9dRCF5rsM3hAZvYjdTbBermGRsvnvjfYOsJKdo6FITLcm771HwPTuAfq7F4tjeksayVGCCkYPSJK/jg1dI33OtqsvG4+CKGIffDUVTvYMamJgDUdQVLDdgwvYZQrZ6rSkaeHoeGJHFXCYzPGm6cJcEzD85/FE4WnLOnUrIcuPl3ZvVkdhGeExGPLyadpnw8vBvDU02XAyEIHPFftFuHw87FEhp2I9p+78+1HynvyIgDE7+/fSFmL4XG+XJsY7HCQpNIuF73YD+c6Eznj7E7v7xt9rBvWyZmsxw3lso8p1TeVByBQYyx/h238iz44Yfz5BDtJ46Y4q3SwMSoyNrJNCeWuQEK3ZYBN9aA3FTb6W4NaFbgRFM0JUTRxSX4PV/GjJvMYw23nOd34eV/5sd68eBAgPeV/fKOPZQ5m20/4BEFKOcKjctl/UolWe6/dOmTaeiq1RAWvcD7k1L38IScia1JQ2H0dkV3seCvqHX8JKFavtFfBdAs+qsRSuFDhB8KEmbfpF9Yx/JNCnp8/JQV9TQMZ3vTMu2KOkyuFkTDBnWZz3557mg5kdwO+akR70HXu1ToB/wN7EYv7+cqy8bj2xFGhfc7DInn+tNDTvvqu7a9SvUp3YVsy3oWMs4+ftz12/20TWRhqkYAUcTy1FyDG+BBHhm8j9FYOCalNFigYnbYNhVKgku951m+iUS4Xb3vpfuiUnz2jsTe0fBYPfLC7sIrqgeEnwgQRCn/CHddZK4Go3vy1Jwm96b1v2CT+HggRfyILAFdP4Px60oQKHPhcFKqBGhkIWWEZC6WdoE3ZpthE94H4jBf91AUnjMYmk8jPYLl2/09liTvo2ncwWttsg0cd9XBABqVy0yjMYwOfuhIbV+sUB/ElXEzGHJVXTRrq+nNdS0qtwbOApZyuLWyT4yVcRL93txLH2eR2H9P5MXwMnBZenTYZ1Gc9eURph08B14Q7aTrTGua48HCwju/ecpNd8hCHuAUbvqyBaGtqcW+VGDam5Jnv095y4nSAuGIky0aOFZQuaq5dUY53bRBFwReBgzjjQijU3WzO5L/iSWXusGOdkOmNl7//ADaNx5TJljWzCti/kmvuOSn/WDi0f7H8Ujt6niC5VJqmiWjoqISBwjs6uWwIpJiiR940n2gno70sSRDyI6ILFx5eBY+3gs8KjVRTsGTzRJjLgLthYSiSEb8R6OsitoSPApQxvoz/2VNGF8dyRNg8TN/AFlkFdG4r6N53MZ2hJrsVvTyC/CQjjfJkEY+jBBMAPVQu7VsGG/yAyws8XadEaLwcQF7z5rhnz2BkiTYjg5H16o+XaDLZKx5fhAQngg6qRH2AuxAEoimDiMKzoLgXYumAHH3LcOClnR/FtNN+M4d4YCYUxiAy+I/OilxZ5IubesyD1fvQK4K68YF/4TxrvLjJ8hKuyojbKxRNF5xBGa7Wrh3miISKW4j9YwlO+e574s8t6n0MurXtcFqF4IYM6nnI8RjkhIOhJGBL6YN/BHEtYjk2n16LcjilpD6RRSdSFcjM29L6w2xmX7HF/Wh9JnuO/U5xELB2eCgRmfOblM/M/tjBOhK82GO1H6vV39AGZdBIQGzClWfnY/GmDpgv6uzZzBY7bwd2i3G6dj13oAcdSnkg2nzez4YMnqQhkTol9iwzv7K6AzK+wqUyGzhEX2H882i0DmWS2Riq4lbV5PJjqUBBLfOiB2mx3QizCIytNE+eInZXXU20WE9Kh2+ewvwDMAJusrs8ueKy5T++cO8boSIOly6Ya0viuo8S8pk6ODh7bl5bdkIr5Vuth0Hz2pR+TztRgs+NR42VI7aQFdllYZa8vkMG0Y2mAU7owBFbvFZB+OluRBQ9cSrwQY+ADRMhZRiWM+7XYyPIgi40GCMq1E8t7L9gKr3sLKENCgpeQuKdnvRMXFYFClgABBOkA8iQ+9stufCCKD1tBBwipi5XqdT9c0GcF+JgrS+qdu+HkR2jx6T0/1H9coOksXQyjN8T/CWkx+udh+GWPV2jOpcCww7TbkLLBSNE4xWnucOEUzonho/mHg4ykxAj4/ulJEMVJSCBsb14JDG8mnB/sQO5F0NP+msD8FUWbmTICvsjMDsRSbcXQd/E3kRzJHpH/3/kv6F0212jBT5M3Fue5czCL7wd0P2Z8KeX259AeNxqwe5n1I85UwWPBwyYa/ZJdP/+6oMZC4dFm3RBWyOxqoCqzmKJkLIxXbcBTM52RaJnBvMFcZj5baNbLJwTxLBciCT5YIMgF5UmxBYURoHrX8jlZQ5JHNf+uli8djOD1GGiaFA9ymBbBi5QlLSIuVtGHWqBQxYNHi+rRVJ3R4soleTp7oYD+9192sgTgp5M6WmACAfM7WeruUX23yv64aRFZNPC5AG0GIxU1PSqGUdcP/5HHOt+LsT4iSf6zozTt4plz0vcWX5/X9wiUDOU5WUAVCK9TWE91EB5zxMd6znIgLQopl7CZP0YMAbiKsrfk8FneettpC8C1GS1F8iKMrLDYgakBkFRUEm39esdnD5UCUCXE4t0B9A7T+EEVhzMqsxV24+4p8lLe1dHTGZ3Iy05APUYc+oThzA6p4JDVHtPILcnNn72b5PwIzZVlY4GGOF8ffNTirKN7NVxNAYNIYxlV3XgA/HCH/ksfJI6jQskb1Ahj5M/79ROaFsE7jIgxgKBATbBbvWX4g7ka4s1UD7GAyNWwJl5dC3eMiMdMXRZEy2rvdsYO6gPkfsyhZWHrklys7wP/pOKnfNccPIWooSwCwivSunpknxRTMCQUXYiH/E2/jo18NrbPgUQZ4RGwJPrK6cz+eN04xPvSwpsIui0myPkaSGMTPeE5niwnD/4SNZKb8lAU3+DzWHf4RTK+XMQfbGfde5GOT8lLefcuGQ1RjQfIy+X4zu8tO1ispNgzFblBvLPPiXot1h0hbgD9m1uWjkhy0hWdzRf52CebAV5qS/MVpAYpfw8qNGE8nszBtpeKdSWGasok6BnF5OY32mEXNN9L0sK666mDm8P3whSGPvxVP7fX0+u7p2Lfct1epi5uoTp4JSgOrvsOY6XRAV0PJ03hwKtQI2hEl4xqjRdHQuNGo8tR2+FDpH4iw44V5rW+DB6HdNTgDGtv2kpZEWsLeY+HO6/1TY3se6i4uEynTsoFaLs3ioZLPyJvzq2Rzf4ItMLefic/MEFctTqyvqlMjThcJl+yYQvH32x0mZJvcG+o6Ge3jSbB6SMR9kmXHslcTLoXO4l+LaxUeREvXlHQFen/p4mNYYY5zdOA8eOeJNs0LciB/dxtHnzUWqKF3aFkazzV7VK+UokmgV+H9A1nDnW4+J0w3uUVSCpWjvtx4c/jhXKFpTsPv42Enu7YwDjGR5tePTPvE6jk+2qGW2l31KNHm3bq5w05pt5GeMzkja3ZtqdB9NPdgggUo//iY4T5bsGkKc6/pTQh0YFG+DsnZw5dfl2fCyw/aCMgf1NmDsMnUee9LJllCt8Hd8ZAjUmethK4qjN0whfBAO1hDyIZCnXG88HHP7pL0dPvJyETeGCDaYgBRGrtYBYROXqVQzhzTPgNauW9mqJEmndxyLNHDJrtUBxQD7Nn6rxCC3bmV5Ghika4Q9ytsUY8dewvMBDHTagunBmnHKOJqbr9Jua7SRdqkMiyN15WXj2buZdJg6aSmu+faFkDh8XQIb/z35y2LiTMcp7s2tLSulBp5Fz2utbcBPAte5HX2X9ub9ZDzd+uOjB3FhTNmZdzffekuNS8zTw/41fzroR5Hwq+u7z1BE8l4dC0VkXVZ2h9JtmABuQRSv63532I/dwPQ7F3DbV/L/e2u4ghE0aVMs2w1lgwAYNJKGyGvXYcczbtt5T1IjPbQE/q2R5X0eNdA0DgI+YELv8qD1Kx+x+Jr7LIFKzc4WG2oe/9ndXKXzmGoYsqWRfcZ0npkiqjgV+gcO3Qz7sqEz2XtkCRQATQVbpWW3d3efH6OpHMX4xVf6oqDjZhFA+wAy+6l+hHbE/fuw+Vyr+QGCMBBWMOC+4mNZJ6fsOg/+zy9fememUzmrqBtTpOIsz6nT9MUXmiwuJqa0UV3KQp8HyXz64l9boCxO4LaANiATrwkS50K7uIURW2Z8tfuS9eavV4mp4e/QzI/u0qDOIpTnQsLZs5bWIelOTNnBKjUByhJdtYW6dZbIH8VRd+HbsXei0QcF0ggNmohK7tAQQ3HSXHsw4P2gv/ThpnaZabxZk+PxKClsoA+1Tt+G6dnuMDFPP8lljSRjUei8iwmpnOLilCbf9iWMgmxpQR57sdxtkTcEq+yMpD0upu5d97Ba7+sact47eZF8GH5R9lO+rqjiNAZ9XzNnK0oJRaUTHLYnB1dfJ5jZfkLAQVPSYKxQq1fI0XRqYz5jRb+cTVsC1N1jf2dF3g/mCm+oS7ZeW+Yv2a2FxLYVyfKlesmhnHPjCf0xH9l6rn34k94HkGxbvZSCnpuhoBacCTtJuiT4iPW4q2fM5tkAQpNTB1mb+/Lkw8EI2cgiHEmAWZETfqerwehN9WYG8YexOOQdashLUakQL1mr1lTJE9sRxeNgi1Y94gprz/1caE5mUtBNsg2MCbF+9Q1OtbYkl3HFAsFQ4ED/+QeTTQbL/1FBDqBcN3Q7Yr9RVrMFjvbIrg9eEIA9+E8THuuRIMZpl7hUBfGYy+lTwdimJdjLbxoxSyXJyyXZQOQF3oScxBJbPbUBeoXIWxskEh8YfZHbLTDR3g+3QczXY1bOldzd6E+e9mZysa9MmqoiCRrlMECOr1nXegwgkTnBFpk3bEsH1lZDhLwZutyqsYbvD+lk3Nwd5PkvtWy9u7IjbY2NQjO5XB24jtCpDMMKmC2YmCDQpepeisWhftEo7CqjAQLDKCplU4aW2p11vHlRHFzIa/pjPXqmn2PYW6Al0TlIwPe5AAdGCxLrlwljRxelEX8f59M93rSnL0TJGDxm7n4rT1MGGZhAFtEZugBIW6a3FlZkFQFcUn3mKiOivmT0XAcYW9JUGKTG5v1DtRy3no5aBTMcw0ncvTjug6mJXgJdk/L1RfCtrormohuPKpeegNEziWf8SeThLoW6KjKsaYoAlL/EmitAmEk/vpCkxkNwu4SvoJ9y9mJFw9fQTvHdOTtzdYL78k0RvA+y7TkNxn8Lx5/ESuX3lhs/nMuMHv0CfvQBrL+Ksb1guIxXGac/3MuzBzmjiJcJensSxhCU8CKtR8K5Y4g+1EjX/eLrxBNtaKhGakeJOOZ3u/aL0loiQnCiIAkGGV5vjocjNYXO2OglZXA81yDvm/5kOGyMPMj4J77cH/BnLNicA77jn1ouVsjH5GmKjprXwOrfoJf621QugI+w8xpGZZVzK1BSTK/uab3pepu/4IqZigxVjN1Jm+3jogMoSNrBbOqUIhXwZdP6SmEyagAA19+r/sS3pknyVqNpKpnpgheGYUnbqF/Im0Dwz5RL5M5Ooc0bb+aeYz1gQVWdcfPszhuI5WY8ikSXcq8PhvyaneUlbRPJdmUR/2/IS5DfIqGpa62Zlwai5LO8hNUMwlaGJvy7C7tujNl20GKVJRY81sOnBU/Z2F3lnDqXEXt3sHy2p+u1woocPKj23y2ij6deFvBEWT8j37+3VkFpOU1K0CT9WqUB0l2oFDjtFUzBloZFfXi5DSclFvlyy25sGvFuyGt/jn6SPYFrpSW9Dp7CByHH1i6u0wMvz34sR/ZaARXvpYhX8pe3dyxr4KIJlrA8iigtHtS7r3hybcSpS0WvBtGliZE+B0c0LmREVY6z0MRV5LiaPkwv14n73WXBodZnrstgYJQmVNqy4az0vu9/pL9XwBk2HNA0BtSuwqry9u2L/j131WNVSwu5JuL2kV5n47CI9FW+nFVTq64qTGlknskvXJ7RmiwOWjOJyMUq7bIUqOC+oIlNTMkCYqZ4jrDim8/nD/0moaR9YTVlpOOHqPY5v1xDCMRM7P6OJj/pSDECmvCOhLAQ6SCu+EE0DVjqEkuSBEMb2jfCI6fmcnrt9tc6lPBw+ubqEBvpvqZ871anSea3fEYkSZM7FSfF17+LHgz+nYaP36FHDXrLony5xCW1a/SReP/N3CS9yi7zG7bQYqN5+GnQzkkp3xOpX1Zq8hZEEjT9UaoeWyqmNW8/nT6ZqSrAHNrD9/c8JSgqnXlzVFlLhoLuo7I+4INguLG/hw4tTaZ+nGHOv3EoKJWslZ3i/cUC018caLThGzUEish5A/iShrcz8+mRMkOcImHcsQ8tv4E5g45EmgTRXM7dYV5fcWFujZGXDwjPhnfVODyztv879xw6x2vnieBvXrtFiZqXyiHyVMHqgvBs8ouCZjV6aiYb8kg2VotARcBbC/oLQVozzYUlsK1ecM3eYKUJ1D2SprZsyeeoIWg0kbomx1rxBdbjm8x2tgsMutsLLjnc32ofmbMB3dqFHYDzOSYptE4/4J00Pats6XyfAUrvX/QrSld2xE843jY3/hm5bCGhzR10xcs/828g9TNO+Zj2NW+dUHzmaMrRHdIfvxgyZ/rc9fMRJaP+EoRQb9vXl6KdCCUiA0OnD4mf1lit6a4oMqm/yISsBRRyz3MkQmwbAfnqiQ70CdUzoxJOl9pC+SLzraM51zB+iHUqy/wa4eHQdA15uxr0Nd4u6ocy27kgOTote+VXL0aLJkGUHEzCzIN//I0WYbUpVEkPWtm75nGrQwtUHNFma7V/9FQ/6PHh+3evjDWUujk3AFBqOlS/YCraL/l+UsbfjMf/znn6wAouZhkuD8DvSuz+vgDGNQJUwZAj0whdRwOkqhRxMjhHyVDTXBWNKr1ySteeju2FzmzusEn53AuaOkFuXLzdgkPiHtI/ZNhp/242cvrx1GkVhAh9K2AttIZiJsG2PK2UFhZ4IqQKELYANwP6AhY+Pww80ckksVJ1JJO1dE7VYoQcEqioNvpNshb8RGA3HKxNh74IztRZUZm/O/3Y1MNk6rtcwvarS6zJpJggzoNxkYaI1raOF6O2D0ZsOabOGvOevaT4m8ExVS3ftXp6CxPUQSADsPuVIuWV1yOofKwqGJFkaznMDypYrtcNWCWSGbAAaI1aBUiXHzvWDvkNIRzlOUsal0nqfS2ZwiFHc6jrFZFULtl2i3NGhrJuwRYCi7qG4YXC2LmmgeFpbKDBfCx8flAtMjB3DvTN22nPaTyN9MqAfQVaU7kQkRzSZriwRhzAZQkaUj5G9D/t63Hen/WRt/9C/iPg3Qota/l22wZmZkluanv66rbDwYNC6RZHmg902+jwBmnNSjVztibcbTJ65daqeR46LcuaW+3YhUQ5DLHBICBj7ilBP39cWJ7gkt4nrEtcHxe+UJNTD/wWP38GXxM4ZFk7dXg3jZIbvaLLQ6/trvEW5a/nj7ztvvAKHzn4OP/YRMnYBBeMiSjs9dwb4lI7XzoijUqDVPF8EOFCI3Wb7xXKrXXhqbZfL4RPpDedNROFnijNsxAfzQxkOJ5E72U+GC6CUAvCixPjqLpwQ8i3BnLuInMB0IHcaVVtAe5u+SdODiXPLtzo131i4oIAUISDPdATMNVedYAB8t8pF86J9/fqlY0sXO/6jFew3h5fAJwfiLy0WcZeMkkgXwrpREwlw7ByZsk2TM56Q5jOE9Vl3HRAMIXuKeqyBmAfPTmPu/QOhryoHFEwKfHpR1y283sJ0/LNzBRnUfgmYdabwdNpNiU3pGThtDrE6Usa0qn3sXr/sjUqxyXU9u0MVSjN3A4CNMoE2fuID18NFxkU1DwI9apBiT82cfx9Uq5qdKAVFFm3tOh2WHi+RnNuO6UqDX6mllYSFcXwIJTWS5JEQidtfut40Y+xb80BXIOno7b8uGPpRoCiWSq9bjaxpzhjHO979qwK+K9EWpN7mdCUG4ko/5ORyyuXVin1Sejt5fjfS6ZuCcyZ3HUE8U74TLQCQF32LiegG6s7Gn+MmPz2Zqb68HoQMmco6PYkviFy/RjmA2F8CXdhSvu6mUHLUBpgFkNnIY8xS3vZTclnatXZxyHfo/VnmSVsLYKAKkzmx63AuFlFl1/jfrVMBE4hLz6cr7QrGEDhTNE7bYLFlO1xgRTT3+ayHRdGVT6nJHoBbOx5pPpMJFv8082veFae9WJyQ4DK7sWmKXq1hu+u3UyT91cBKZE/ikYtCUMwgX+rwmGuHbnofKIA0EPm9tBx/70tA8hAEKVCUs1bGwC6d21EwUosmd++CfNnP0uPeWBGin6c+4oI2ay2F3TzIY5eYAzMXPh+amGH75kT77hqL8KnI3JtMQ6zAH4jnXUSNoFqDJqSS+PvQ2pmOdfoKXBr5UI2+skjBT4Q52KTo8a4PXTXuK+ig9W6kJO7obLILJCfu98EycVj8hklqBOnGNbGCUQyE2gs/R+omDr1z6Xqgrc3ngVUFkOyJ63QUCwQU2aqRB7+CBMVTQo0EUXGRFQH8Z/6lEDK7nkhEDbfIIijJabv0RW8ypUTVb3NYH9c+EsdlrkfH9RepJ1wfpSYkJM8MZdZTuiGkkdcxPYv5wi0GW8e7PxyjJPNIN3LAb8G67eF2MDO5hXYcK1vAFfX9b/pY8+rIKwero4NUyQGK5vTK2QLTwF0eQYw1xGier4lCox27qL+vBqVfWyjUTsvrPhdwWEn1zDhwtvyFu3wI4kdN5dl5R2QXPS/lkZ+UIo4QbMCuHeehJzJu4UFCrw6R0Ak118NMzgeVllRCCyWTJi6H4VhYbxvvRI8AVegECN0GIj9HLNXwHpy11uV5xjNhqPJ1n0KJGXr4HKFiqFtvqjflMfx3kdL31UvHttnRiVEV2BL6B6yd25dJj5277gCO/AUgJeU+I6ALXvjrUTolnrFtN3tyrejO+iNjAucZvc306OdpLM3na0VMeXpvZvC01lOzkMvz6HLfVE9OXW/IlMHc2Bek+NCnSoKLDcEbdyo4ujn8TTVQRRMpq0jedi4rD5vJntkTqsQrpeiisbWtIEC71vQRM+DsSpCPq+8kyQ13aN2tZbmPKKOq0mxEuRiXfmpoYLrCypwHY4/J7nzOhrWdGC8Wv6aqJe6ZcPNZPSz7jICSytm3rxvyYBrOkyjH/DQzOl7+4xGnsq5AD77V42n7VqwwKxjoqahUDpSms9APiG3EXM691A8nYR4t1nJxqoe3QKiOarZRpXTQNppL2toJamJQs7KJDJNtVwqHZ+uTiA0whUKRAkZ4JR6ukzWfySNfgDFnkYG6DDHfCYo002wC/UlzxlNwx91BTyv1HNU5hZeEz7lsC+Ecv75nxQgOvxmR8ZdVY+POCtUQvkQw3MuV/lftOfZhbDrpUJFwKtcSPdcbYVlRshnqHyN0A3S7bKqniJZ2V7lERUPcZVD0WTnEDeowwE05daPECGgkhB6jCeoOqRfu7I+h+85lrvSa5UMlDnhTgMyAYgKj54sI3FcMDaKHvgeGsrZ+c0LKGRPi1E8zI+Lc8AKD8FaLZHnMogJWufkC04qmWKOYp4b2mpKV7W2RWs2CZKzgwec5vy4q4kB+NecMtfGtxigksJCUUolhcHn0MxUJvycmtXUL+seuSzh17m/mYQ+vgsqDEHoRSPbYmlz2uRj/TTWf4hpYjN5//tZ2jVpQX+ePes4jTzf78b+0lHsclZXggJZy2Yy0VBxb8iaG/TvJpBV/gfBnojDJCiS7RLgu8UDu1d+BlDG49DvCXZaeAB96bHPjkbh1+REdQpjTTplGn2VuoLnNWg5J1ybbVdGZx2MmSCSTCi/SDhcPikpFCuX9PC+lg3OJhH9GjG5F09aS4lPRzxRqv6mWUte7gZHON9BcE8QfKAlEw7VFEcCv+14soN88yKel2TTvpgf4XPiVUqzT8qI1e47l8z7VKtUE1LI/GCFTYg5NNnSzqMgSyj8UZLydxMknIj7Xz+uOq/X5ihhsGIsE+WQZq2RLJUWIwn344pHRmAvlyDmUKRtDhBbbC8iB0vp5F73vtTB/QCUbsfgHAkEC175gEJf2ac2vEWWczTAqau6o2B0WGOBcUmQujnkKJGC/UDsoMhOgtcXdg2zaiu/VMhzxTeMIZPQy5T6vWwGU3V8WOJb02uO2ihs7fECcfbpCbVn0uglGoSHL/kzqVFjZf+rCzf2w/qDtVUr4r5PjII2B1N4egbmMxpFC9UZ+ffng5LqDeqCtoR9QVKKbP8tdIk8KXtymJIslSIngmG4y1Q2rBpe6052zwCVgyGGmPpb33CoKCb/hPB51Bw23eDN95uyV44MCc2KnPp7AXIAKUWyo0lDbjB5n8zcb+is2n4PJ/FpZ2HA0g3wLJ/6Q5+CNFtzIxbVqHH8yWXnqatIycJtiqLcr4xCBjMPmI16cc4Clr+tP1G1SSkZDmcSledICIIQ588uOq6xPF4+mO5FJel5oE2fZKZAyQQT8VYE5r8HAqC0tQr9BpGOcEr7WEhXAxiWK1mtJjPxJ1ute6gigOAZyh9iQoAZ8ZDJJuLg0C0PgzJiFGWvDYD7nyu8yJtqkYL4kKrtzX1IBp7DeYbWYCmEMVT57uiuIotddwbulduJbEWMXDi+/jFDPci+7D3bVkWMfgwupLgChB/md001HOF2K39Ay0pGdpr0vawzGYLPg3+ApUYVQPdieFqaarFEyB2qhGGzfC9ZeechcmJjNZcBIHzsWBmP4t/FbDNku8QAOyzuiadUJ+n5pU+k6liMN+DtIz+B5S2gf2oGOf6N/oMYjnGQvM4RXAYtpJRdd39Gh93zn66bdT9wv0vVkfoetMIVOxT395pn9DEW31LDbx5jcvWrsNqh0mF1FXwp4HJTHSKpUZCVTAgGuX/o41R/ewlZzyxGzsao9UaP1xQTyoSdsfxqAUWaY5bkqd4jB6jZ4UeN6z/VxPsNtXpWA5/JxgAyzD6MLQcmn2qCT9vfHICHZ8Ydy9vMne5TSOTzgiWD3lgntmgkODDsxK35Y6Z8M/Uw49rf4jTv1cXklfwuusLkBcqH055/V6+vZzCHAqNKA6pgmQXF9iTUgeNO15sCqS6LcoH6AMwzFQYIlWxNaQGoL69runqERy0WTYugpHgm2/Xr2HGaYk55NDXmE87GPJTsD2UtBfPZqpSoA+DiXv+z5+5ZgVgCLh8St1zFoWTji2Ka70Ffslud42OSvyd8MZluRnP7Ekn8Mlq0bGEYKintGfifOqag9rWw1SeVb/RcJgTZjIi0Hwn24F+wvF8QVvGl5LKmCERN+D8uWpM3EgArgUYmPv5nAzkAJFVVew65suic0LmeUC0al9XQb0W6i3GaSMHKz2o9IzhSUi+GbTt2JaJNOwhiSjL+Pi9S1erjhxnOB2Ma07AjaJMCUSQAAN2SNfCPc5fzQpISOt/O9B5adW1vCxokxLmcLLwXK9pHAIpahbI6Ko0LrsYeQUQNgeN9iMo1+8hsT/q7lym96qSr8Ff+TLoYGaGnCrBruo9YIsG+jLuilB2VDNmvuCf/c7LIX3C6il6u8apAEsd1/qtBE7GdnlQKRWqbg0elTyP/xg/OPZhQg3nO1+/Wtbsmnk29/VV3OrO7kev55YtkTTTLhWRibxmb+IV+VmzRMUqr9A0nmCzv93u1LeTqaD855xKyVknD/4dKNKJhjOPVNdaHiQvmrapXcm2CIUSzaWPimX5GKhHU1pf3GRDSEPnt9OogcEvtPd6HPMd8SI0yCniaefo1LWPJiSCu3Lx8ijJbyHLQqtRuOQnLhUkIoCKXiupBSGVqzcNoc4FpNAKNmoJCSCGMQ5Q4yjjkwbx/fgvVaFZJB2PFjazQ5MzGd08UgsHnZJTx/8LJRa0X1yil5k9miCuMO1X91jwiDdEG7KgpwLa9x3J18bJrB111LrDjX1j1+9TGkNRcv5SdcVMY3+mDxiJ8KRkupeiD4AboO6U1ogTiSuvJwUYVe72+/r6K1wFXHjvUjsNo/WXCBCl/sD66AtF7hlOizhU1NQ8/zw0Qige3qEWCpB9LH/LmvpkO6S925dldCR9X3YvSJbjAtyVwQaRKpOYh+gHDujBzOBpHoQqfy/WGOdK+HLgBCYI6+VA8T6iRlWOQQ4UFg7vxfyvLhNT4VTeKUAPI6lM+Eo41fcPWpVmgh7pj1aJzH8Os24sw/V4dK0rhj0fZfBfhFzRtxr5H1D+y9f2AdLyB2uTjxBJ2x7ppHS6Nb8U4UyaQwO+sMYQWAxX4bFN+7y7DvFpLzaxtev3oKIYJbGDghE6Wtq9Hp11ATYCQ50RvuHonETMLX/cMDvtO+qDRXfTaat0o6eEqqyuiRRW6pVWhoPsSt0vrKWe0YKIcGmIYJvNrEiPpVMT1shlVpbG5xT06bF6ILlnn3q5rL6xOdLIZ0+qgyHiSX80YIEm4l50SGI0HDNXg2IcLmv6+Bu/xsmuYzuXvzBhNsaQSM9n/wIx6mRqrUSmaPkb/L+p2Ktis0IbAKF+2hpB8AdiMhc0uUa7/hU5o9ZSCF3yVKq9JX+v1tkYD+o7ozoRD1GMEa7243GEMBld4XTywls69WuyYnmHIk8bGMZ3FvNvFHjn9VJ6Ckv8LRZjF7XT0sk0F2KSmUeM0O9++dE7gwKKbZzhJtFOhm7MX+s8FghiP2RQRdayBwzev+LfE5zLLrF25Mr7B8tW2SSasKL+AGailH3HhtiuzNKxUqnbOolsP12/2ayWXhHoEmYi6BhLkzJsvRGUkBvlcPdedoCvYFTpiYg2ewhg6Rz3T/To+uAX8MktjwGJF0K+HpkCW9JgmoxNEQRRp8Fnsh5h/QcGjGRshwSyqDzYHxcLMuNJ1u/ZhkU6LzztL7OWlP+zLtDP0/0g0Cpk4w76TJGN05gw2J0rc0GY9bzd488oqX2luCSS4e/DUudxSYVgwiPyzuaYR9i4r+GTe2T9Up7y0l8xrwV5ylYTIsh4ou7xqSFBOszN0i3MuXbGRxgHbJ38Sj0qnYdy5eM+1mWigUvXA/bjLEz3IpsGig0IgElpHQAVBZR149rDY45xSOIUAaLSmFkYVJCEmHzKOynM3dYcqM+is7Ldkw5ecsJOVZf/sWXVQgk5iLZvc1EfwJz8JKAggDtvmGPwHtXDmeMlok5gtUEqYiDTD7GfTNlG+5cCd0DtmAgoJc9XMQibFo9dRRvjxbZaIhIHHsm/y1tCd3yPzVMksWW0/1WGW2GghA/5aeHvZ9TOqvakstetZ2HBEvWpZLzjBp7s6T4pJtBgTaV5OZbRo+sDLebwIytsY9gZ1dvtA+MRxiEgsOdkPs/jTD9y29vbM/2nUgs8e7X2uIiv2QfD1bEiIMoC3xGLKopV0eq26cmORPqz9E3Zdts49Xkpz/Eq0D6wx+jO4QSsgU4HfoS/yxJSEZ3wIDatsgL0Gh+2oJvvQjuPLB1TQ+7jQDStwcrvtaOBIwsqRl1YHA/J7XVBSggJHkIGsDjefTnijtfXSDXFo4IwaS39t7v3kE6VKaz8YVNWQkrPeVQ2rZVNkgnHU5ivwsm6LJiYTna+C8d41SDLMn2IoFAvvH8UARlskCYlmQLxPn7ZM4HE5Hjff6+trRcV698JhVe7HVpzaYZvx01gqDTkHHqhYQQVS3bzuAG8cwrl3EfTV8UZIgLqyKKwRHcj/PkbtEDFLpE4YFdQoVbh/1mpM/OUhfPdQxN0CNHj6G0jiNDhotWYGnINhu1pyXezB2MmAWitm0dIC4bLnyAMAHuTaIkDQmKuF52eGpYmc6ZUGpaLS3DQkcmL2MXvDqR1cumYvijaFEQwhPkaf2eTe/FXcEK3FWQ4FhhD18YFKI2s/4jEYxbKe1c3Z8IeO2KBzb83cDIhTRVCUUS0WjLwlyMa0CIQ9Pakw4F3nnEsR4HeSksLH76BNMSk8LJm58ra7yJ4q4QCrUtK7OyJ9qjaI2SMuqU14v1FdO3pZx2jj3Rtfyqv1/Wze9H72B3OILcWRzazQ/lOvNFkuia+Sc6i0JfHOJFCMq6cp0N1QfLYl8rskRYvAZRK7KSny3aYFgemHwRfhuIrppEqz2Qp/fmn+RHmy+nCxTwZHz6Fch5mDFP72f4TENGbE2A9hYyRP4Cllv5BTY/uveUcKaTINgohVmfX0btwcAlj2664ipzLy7MbmUOtZ69Saxs+TXRRJjMCOQ86zOL/KudeD9RsVQtidJg0qh5PinWQ2luJAAyV2pXQ5gp6tNc7KyrD+SbMxhXTw32hEP2WAOtlBtqEWe2qSf1tfVkhlK1TbfZfkR1L38LIe1Qc/fn7Pve4Np1UB9S9pIuvdHA3jx3SJ2EDZ1cQkgCYr0WP78unKYGMOcJOF6Lcvvj0/RDNE027oeAnb3VXpXmwb141Oyp60FdDBlNjKYQ/CJyV834uPnUTB1isNjwWCyir3JiA1tv40ocq7RFNMYEngC5VbkPlsUzdrn/+xw1BMFQ5uBpJ1hYqIaNyoAw3gpSKOdC43ZWleHpNAIrcWYhe2V+Qo9HbRxg+48E84NPkfra8AM2CvRKawF+OvyJJDj5OmAHTEocnt8RvMYo6VOvrpWJyNG3rcXruIQPtZXJfla8DSlDydHAjEIXevDqCYYPhsVjqDau5KXbY64BkEP88Baii9E2RWJp2pm5mhFtjpZus/qhJNbruz2DJIPy1Ghk49vyMjTWl+ToIuEA96vkgx78otsTMLmWgy14um3TZ7u5S3wCddMjCVmkaPF1SrpXeAXLtEbIBd2Q3NfFvrjhJHD7fzG0cKiGAFFbJMnjw5TMwz7YEf3Z61tclHG4/IoK5kwjSyeZhJ90DjmubFn56jc6YJVS5xP7jpr6TvZYbHqCzQLdjYE+5HNB+WGnDzOIZ78XiXkIoNVNjGP99AmGwWlz+Oa5VQFvs+ge2b/X9ayNokT2zbChcNdltZdKBHWrCzlf5QuD2J07xv3oGJCRI6jhM1o/aIXY6HzQ6bMIRWhwBjKW7HvWSRaXM5rubA+ravzOP3YDuUjlCiZL8cUWqdZw2TnQaGXQMyafv+BFSn+5a5AWMzQkAzcu6b0lg4Ryx0TU2qPmJzP8I1+evebunZ7N+aWP/V4YjXkw4rUhgZuFAmWUh94AY9GNevrw8NwQcmFChjh0mY1j6ivulD3QUco7TZaGjhunX3JZpAV0ZJUBHDEGzAZ1s61y1itIpPMbaCEOvCMDATDu6algypLfwM3StJKAHd36nZdf5rAX24NOZPNZeOGU9CNfbr/vhjySQkRwtFovOxEG9C1ZSr7ue6DzJPmcOZc4t7VBFyPpxeEDlq+sIMQKJUe9gfS97YNHUsiRT2KcRAZ/KHd+rnl3vXCrw4FlQJNO0/xWxIXX1yAi0d5kAQYRMCdcF7+ax2Yc+597sj3z6nA92HjsJTGPDFZv0LbY+IxjheJM0oeiovyPQ04aYabTyDRsLlmxSAHJM8X0G6veKKN2/2/nnK5pyQ8Wd5fK+ui/Q/jA4cFiGuvsInoaHOagJ82Y/SPja+TjFEcli9CATQmr6Se8xCpNze8tSWip0AbbFBN8Agte/eLmACM7x5TElTyN1F2FHHh4wD5dVI5W+drTXDdiyRfQtAWbK/lzPJ92Q4rVK6Ak6SSZ1KR+IwKtLAQXt2KPTs/Dqzicqa1BH5ole84nAaWXL1JLFCIGGBJcamWLpVLmJLGyhvrZxDQUxSWR+/KPoW/B8wHc+nhH/3orSVG1HpILwFvcSIGlzbCQeCz25eseBIopqtwNFY2e2tbUzu/l4SpjeXfuQw9FMyjPh2EvZ2a+gA0qY9fRjXA27UXCjT4ZM1sJPLXB94OqCySDt5OqNq33A9SfUKEEoO34blKygrUQpiZV7viAW4c7Ka2ZNpnppISA5yeRJsSee8w11Zy9ZUdX/za6izBakiTnVxqQh7+pFmUAJiGYQphGOJI3KQafe3ukb9lsfpbH3vzvXWj29/DlZ2a715MDiun5IrufUUuBlAmK8hHO4MD+Px+hzR+EtTrSiZG7vls92B5GPnWdc93HRFbn7V9JH2csr7mUKeZCu0MerOSVXp2XFhiqTPmkQ8Pl7L4uETPJfHIyYtVKosl3jQCH3iLSon9yhIN+8Cs6oDU/YhtOB3b5In0ZoJU0s0NsjCNUaATU3G/UW3fbhsbMBawAuuCN9BUlejihtLLrhJdpRzPIYRGVeZflPMIH+g5JPgo2lzR41y6iR7ue/8kM2BUJjntAF3042rrT5TcNU8sl4A++o5R4Q40HxXmBGEsC9EuSW2IabMFvzTLTbLjHbsTdrJ6MV5BIxygq+9WuHwf5iVGhsU6PNHTQ9qAyP2+rt8MFBkmL3bDnkdZqclw3jT6Ue993cbj/QC21+FIIUwxMVF06IAAirvl1LV+O2kIcdj/2havD4PT5CRQWf4SRuwvh4SsBknatqX7P3CQnIsLzknP9H0vf9YANmtrn/iU3Nd+qRWjN7oRNnaKfns8bFPFw1H5rJrLt5on5YIQfxOQCYzoPhE2ela7po/qocjXRuavngFUe+yyuKnG44lpNugrSjaxvwIpu+FOV1nzoExTLKCsWqeQAhWIwkxFEcLTMJma45YlpSf6J4xujIt18AwGFhZoG/Z8GT5bj4xGRVmaN0DahjNNUegxwbZ/hWawDVz+ArNzHeKhSMzOViX8drWhPLHIC/d6snBPrgVyPuK24A31m3TkLVb9gYAAAAA2c8t61P3BKFXHiT675MiNCQCFKi+v3it04oBmfgsnNiprfhbAK4GEYgZ0S3eD08CIETWuqLIDGKlqVXTE7qrqewW7+MBLgJ6FDeAd+ILwyMpEGH1fa+euEIlWJHx//yrNj7R/Dm3AzUDO0AJdj35PZz38rqcZojBxeoXGebbXxeeQT+KvytWVKmncyZblzzz0lP9TrcNppZPtUbMskj/+QHWcucg7PFy9MROqaLobqsXQRdS8zfCvKo1MjpdXsIGeJUYvdArQEFTLFmmoSfBuBxlWVBVRqv45Q8RJtrtQl5/F4Me7PcBUuYryFKzPNhCAObLb/7GT9AaVoDeePTpi+/pW3MDViCB/mvaL3Ih4jDG1ji6Xhao3xecCWappIO9ZuVl/MRXpLWQUscf41krzvAZjAUvXnjt9Sn4XfpLdXe/r3JNmupXVyjZTrZPRMIyL0DKdAAFWGAeR9ywIBDa9hjdcVFgI3wFijqpx7OD2FXgrtSl0rLioOrLS+Tj4IkwkuR0VOJCeRsovnh7MGZyY7Qn+rqn9cf2J0svZ1aGgWIJj4WgrBUUJ4UXWgwAxbWmTc0fdsbikjrAHU+GbmX4rSflgN3dvrvlP8Q2qajt2ABYp0Omr/uxtGTnuuZ2B+GLbVV2IN7YKDJ/xXjFuJ7Tbd0li4a88HljtF38W+GBj3bqDPBI+kyHaeTSRnu8SbqCDP6ajPKoH4CX8x886R7UNtWh0qe3E/S545JIWakhwQ4VMVoGsxTRqKgumykzPzUdiRO12XgGsgXrhAKbdcmwJGZ09eV3umclwKz0NVqlXL5WDuIk5O353GmH3N2jXNW3H8SvVCE/teg9uvCZmfSqvPRk/wC2p/OhTXQzCuuNRF6qu82jjguLQO+Jo9+0YaS+tbwZ7M+IKg96ex2OthisDMiWLnoOh7v6yVf7D+R4QL08mfLG2ZAtA//HGOu1nhONl2Rd4Hs7Ciyg727tNV73uHmrJMvZk+QvEOV7hi5JnAqgvvAhxsAAp4kKcivT5i9HaSjsRMvWK6kYgOSfd238qmh6/Mk8Zqqicl1GCIBZDZ8Iq2yV9gqj+IKLnxua8wRTEWQZ3l322uF5CWl07TxCfKrqn+2qtTFs4g7G0QTzgYSox6f4+nELwWNFQjxrYQ3Qr+tLA6XGXY0no9Gg1ldFBCtIifQegBlFLPTlHCsZkhRjOQFsChQUlnDVoJJzBzpTgjiqwnkVwC38n4rd0n330ux0KYYLMksjX/q5o37mH+/XX7vC0RxOq+ANljC7LesxWaGRRUmw6yHlgAxGX/S5jDRHZIUyK9/EsWvJmuvWvTpyJTKDbfTXM/eG3qLn2pY6Stnl9i0fhbqaoMyClg/cef6bksYqXOQ/mPe0iILTEPxTxINclAFCCE8M16LHt1GQY0p/JfKzIj6UnfMkLXBb67MJrUiEnXUuwHtsLGt0JNf1yemXuemBYeMdRoBWAtb+FzBK+FolmnKFmm0KakMpLLoWYxE95NCNb2bgBovkFii7U+P2nNnOwkQxnYkt7ludfFnwc01utgvxq6qzjG4xPGUaPe1nox/ySjNmvexWKpsCBwA2msZ8ImrS1jvrjHqa0Mshjo4jnt1ByvyN8AieH1ayZQt7Z1ZDvi9w5wGuPRBdSUyElkYVMfNPWtlIyS0WbYyjS69ktm9ZqPrTGtPRNMAOu6FrjuUs728zPLCy1Ye0te+SGdrsgENX1sFzK+ZZo0p2aGSg/5t5w9L9BDJbusad7Tyjjnw2tedOSP9TAt7WUDqZYk67GfNBC7+ncEYNMreQTWjt3HYf397YBAnXpzXJ28JF1CIg4aB+LAE7ioist0I+s4RQqk11rjHzHU6/ZwhaLGh2CE64GAhpNgwbBQn9YiYokMYhxUl2XuvyhjXUhmQ96xjsrx4ZFsWOxwFMtTA0uyRf3CuS2OR1s8yhj1yhyj4uQ+u4CKMbRkf8M+GbfNgr0pOyQZvTsTIOJbi/B1SO3D7HGeopSyFsUnYb0IT2ZJfcUaKUPMpifImw+wf9f1sn9KyuhuUj1Q1fSCkSzGACBlYrWwMTL95olkv1fV/rLf3haqc7u22dTohgctvUp27XjCdOZ+rZ1O22zkNNMDegAp0gzw4/BpLe2wzjCmZAnxkO0boNO5VO414CvgiXpeapIo2lFtv+R4QAF+7XBfypA4ujf+hg5XUwsPq1huYxHqjEt0LA0nPVOw3TELZlrKln9wBan9TjBwWqA7kdG25ox4Z+IEKNM5gRs296Bi3FajTbXn7J3Mt9jygeNSp0tuKU5mS44/tTwO0qTelX9EgjxpWERC3qRg3OGvO0p5llrnTXZABSVadFcmDPt0fdnYv6kXjIU8PNomDpeNb8jEA9w5CW9ckBVDhhc0UaG8+2kg4Nmky1ssOBW7CmpSbVnqeMs6W70lEE/QCEX4+0f/is7bf+LXOonuBO5MkHYT8SxbmEritMnzX63qnl77dYah19fXhOFvkG1F2Ib+Ug5yhAHb6eH/fd4AOEhRfWMZ2lZMfLkgmhSmLGDkYFRBU+YE4ckzHuIC5rp6azbKyRpQF64faTYq53LCsYdPtzmLT7OlOoFs2HioMV9Oad5UwKjUoiNQkzfmvlXWoDpgbrgd8lAlzdK0qAARlN3Rab8undV3mqIYIJRdqwAsri1EFqnFLWHAIr1c9Dh7IhudXq0RLz1zXFXrWNoOIsB59gBH1y/94WVeEfXcAXqo/NgFQXT02tg1HaU116eQ33AxFtYrIPB++6wLl6f05AB9o0/cFP3bn1h/1/3rCM7hEVH9JCzB47LcKdlc9tZ5XS38dikzDJrkOjogNWKQNyb0d1ImyvSB1KqiVZCMNDp53pFxQCh2mYSuuRyHmGUAwYxMnUDYZdTmiYfMWVmuJ8kU4KgdypJcpUz4UosIAtyTxwEcSrAACHYNKG15EKsM7l0Apy5kbCfmHH9pP4gx+URQxen6B5skdXpv8bUBFtBEVg+dsoloJNK5mfV4cd95j+ZcKhtnB7S3AFnEtP8Fe5qImTpE+or45RaXU4s6lLxXDYesGVNGZfCigg1tIzCKVNpg3T++k0jfEXyVtvTtoDreisbDvxhNawklyagA5V0MdvuGQrmQaAraJTshSxc0Kqk3yy8ewULLJ8kp1i4iTJCiH56AxJHZpSKvN5ZOv2BTa0tl33BhPT0jZJhnu8LAxVSQfSyXkQCoj1gh4/jgzR2Hi+Zd7cKumg1GnZQUP8UoZoU19RzwLwFrIQuptqWRddyRfpd9POstixGPuRaIBThyRqssXXAMJ8NQOQWqTzI51BaScroBKbFSBiwHdu+WjXCSr2KoYw7sfVLcgVoH9monWNkhLJ/mjiefE76Xmx7DsHgD1tysnej0Xn6zKu+basBiwqNT3JPY7G5Kgt8OotlXfpqGVXigk6YAiZjTqBrjzCYYMjj/RSk7BHBS0DkOtTmSsnsVocNM7j0rZC6zGhhm7GNYg7es3d1VzKjzdPUWVrYvinHmpZawtkX81BuPgLm8eEUMfAxzICNRNJpTpTrh8UgBuYRLJBaMS/ib57TMoc7Mzq1AAdyb2SyqqKAr8x7kjQtB7qNhrvgo/qG0bqt1EownQVsOWDG0ludp7UN1XUGXF3NU9k8H32Yn+xzqYiryC1p/GTVVcjcOqUF0i4azKr6GsiT+Akg7qzeEeuVN/fypItPtkboaphuvw/a/AAbI2fh/R5fZ6XFDMdac6Oz8JWxVHDtzQYmfagWqVmpXMe3HryOzzPryfGyXrQ9Hf9dBQXQArLFGU/wkWNKsTu5113L/gF0gN+RvHsTP1OM15QcLTYG0s2sRBx67Ox+JXxK79CJY/PdI48WLUlU7NkPd6irWtqxW3Ab5f4wbUJFLhJlywmafwA/Qq+943kxU3g3lC4X9G/ajUCnOhGABjbiuWw0PfLutWmsoOGFoUkuhN0VcpNJ78bbj77uq537PNqim1//0NGfyf0Gl5SWyMxa6pI8ISLVw7J+9waE8uGLFBWOrXgA+JxScdA9yRyoyekBb9DAG/+BuFOKP+WVja6PA1RB+NWg1oTcj/7ChlbANKKmBxsOquBUitR9p/VMyWwDLpJ2OZvAFrEh5E7qblt40GAziMMoNpWjMb+zOLAx9sWLAQWfRwA1w6VHHZLEjTyhkmJKxzZLdoelL66vLmdByWkAAbEcSZSj+wxuCxxzrVoy+Zoq7Smwuz40WAzUe9ONVYlBM4/JqL56OQ0wTNzPUyUkyhHhSzgjmdHZ5nyxMUsPk5x1650DPXfGsNyG5gHrN4Cl4ZBLrwwdbusAIWuRYDPl52c5+OjRggVLDwLNN40plOsp/oQDfGavqtHQPRSKJPePanIFOW19+F7+h231poKjMysR2Bx3eRBaE6nvoDog6J3/XlTe0OqS0FwLkKWqO5WjPbYCFgJbS0rTouoQwmA1YIJdt0CNV46g7PNrRxvVYZ6e2U9DDFmsB/ssWcwsTw5J1e4/XHPZeD7MP6PEpAtoPzjJsADIrKTr3dNwrbo6Pk8ApcoR8UFnRMn7zG5TrwtLKTuOf0BTwXJJbVNBcZ1720rOqdpiYN5gaLcWK2vowMqKU0Mn0GVyOW+8fR8kerlr2y5vHoBCdz5DZjkS3dGYTWUuK2PFel3qP4dfpJ07cD8ODHzs7D17cfWjJfTKwLIC/XjKGDLM+CzKOHt7ZOKJ7wzygyV5PggILjBHzJ9mG3S69/AA73rsytkri1Y3/H/nR88evWhG+UOS6asMLIPlwEaklyMHz07ag+Xu7PKwBBokOWyZ/mkY2CPyxOJkOCmTWYm+C+cbWmf1tRII3rZMYouLZ2KShIC1M6mkPaQq5UZzzXaN/7MCEzobN9/S5BcNeINBk23nsmkWYfKmG4qXeEOswmt0sTc7gtUnHfda5VtdKONQQwU59A1iDsE1oGP1bSI8OiyIV36eidPCifUAqzraAxNSurKcY4kZrHqLByh52X3AmFBZB6w/oJJqS6JaThmpQ+6nlz44s62xwxMYJqjYvrj8hZ2zNTX3sFZRFhj7QAkmd7NrVHmWUCcGKC+HGu9rzmrEgzYnbcZKsbde8hJVK5ZH1RhXVLcSlI0+YxZc4LZ/FZgF1qrbITN9nW2FX4rKHNQnoQQhzqpJcfwhYAWUlBv9m72Ca6IUYdzhQEGxO3bMWjmK8M8+eobyZeqPBHEKgvOR/ArALHseOz+8aACncNcyRfR4uQOQEhm1LSAJ5Ks2wlauTOmagERpv43FeypQAi0WQ4iKpV7wt7RKZmNvBpoMaDsReiOlNOiKV0AwePAw6fxP7vbCDSRpZL8+R2xBpi4RRlNysZNOWmcZQiCW/g8skR38hSl52McrrYd/WDP+QP+P8JX8MxGWAIcnhPOo1+OAFgfIXpuLKT1hIUgU1QB5CZ7hOsXdvY9uPSE2bCsPAhVSQp7lRDgb6pCFOg+JlMzU4tanH8hDXCQ2iP1g1UHOBbbTSxb+SIhnfW8XyTonit+YjHbkz0uZ9cDpCkIYVjxHCkHBu3Vg+DRFNLNauqBL5G4jCtaHNZjwSDfPffllOvukcNSN8M9gs7gO4K69g0W0i2M/UswnanPf/wVWQUpKFR4ISoUtfWtTT3AfK/AKp4MiPG4zOSdkByZF617FBKZzCrLDTiXyn4LHIlQ7QTxPviPhyA/xXXYt6f9dVsrMruO2c0b11bV5Bd+aJVltIE2D0ZiH7sI9WsmWsEdgEGrE89wzi5h25qzBmQj0eq43QXaG/pa8s9n1/TfZ4/ZF8ZxTez68WUa4W4nIVFOXMwWvs4lIxrRGTzec7xPRJ8amK0qU4xm2F/FykPepF1l3ctgsiC2bQwgyKI3H0HCVA0WYXSznGQlExUHztnij3M9DcZhTVMX0EMqvCMav9NgEHMBIbD8WSd7R4NoOB4RC5vTZHF0eqMf26xubJA2K8UXPhihkdjKVX4zsgkjICi8rWgFgzGBF3XfFLwZup4BfX8SqsCT6oUG4UyRgSq/dyuIHtuEntSP91YFjHCTQTh5Fvnq+dWAbMkaCcU3hH3ZU6XyxBKlEBJf92Y8u9exdxI30jAt7ezqpSSkdZdkiX9bbscMBVkRwdXxzmbuYT2wppqj3KF6qnBn0Y62JVspwh2Ekjr/IsHFXwHY+aS6ULgogX1LB1n3I9fwKZvWjVcxpVHrBoXX+tK96ZMMPk59Opqm/R2RAlC9im+sUhNJWMvrq/UanY48A1COikxqWdHufDAA7JVhoDWUyu02ovXaNNvUQjlzVSPXVcyUwzkFWtYyTtu2DLNKjAhBIJUyAkXEa0ss9aWas8HKyRdhs9s1Lh9GWcda+ilqd33W67RSroyTXKHKeCS+6N6WWOVryTzYNndw9Mrkq3LcNoE9zzUWON/fv9GokhxFsh3IoQ7qtDr68qbn472d51P2g2mKn4bCM/12CZu6/m7vIaH2bpC1Y7h7V3TGSjMBp1/4MGJWP8NylJTRg+QMNPqOOPnI7vXpsERbPzViRJydSXHP9h0bsL2CwX/qd8FQcLN48Nz6YuA1c6EpsNLYfhx3pGplXnpR4qO7zZTUufb2IzZUFTzTEYJPskzpgTRR8bKWdXv9c3PgSTlHHj7xCGDUUlbfyv7e4F198G/pl9FI/bDezlqrpaSanR4BBPDoq4z/4TBzG1fyxNG3q1QT8bPNjmaTUn+1XHVyQBqB47744LGo57wUaKUEEBvYHRh0U5CZIW/zQWX+DI79JIimdNP6fD+beKMW7gLeNn+pruC/D/CYnJLI5LsL6MDHGV2+lxug8J5h7jdvBdV9vtLeaiFzB3ZtfDBkJhhaDgVJUMbZosYJ/Fo7TxLXhvn05x+7pAYwTJS40j25uLqJvw6G4bHfBMylgWZ5zZyZoD4IZ7eTJXbJDh2xFabh/ezpSSZcU52Bup3L+oI428k1Eg6E+DH3+hF20kb9kbiDuhJLUJBT2luw51bf7kVzjG8261kxJCeU+BkFGDiud5NtImJoX1sKvYVV7OhuhmNTJGlvLPNhDAbqIF1mX4D1tJa6Dkz1BUk5aklucx1vOoG+UqXDVgd92/1KcRSmv6rukCLinOh+7EwEk6+7pjO3YbMJ3fig26t80Jt6lcF4Z1hf9ukVAmZdYwjpI+Vxic3LDG5HWTWs0DF+ueb3ZjvNdQ3xBWVHJJzNLMZrSpKQygKqxpPeUVWydcy7oc4xH5OyjrnQ36qyEc8KMmC1/y38WNorO6OxaxJDWnrXF5WpCyfxQFQGH6aj5FG9mrIobwmlqr0mZF6cZzz9FuzEPPrhNF3ySt4y0S89YHfZwr3tahWLy9S+De1ODSVNLJdp1JJGd7jaeXiy0RlwtUaKymBXerHOYOI2LDxl5/5nVsLtKeQzV5PEHByZgwfPnttDA++XHIt9IXTkgXoTDvLvjcZNOD+jBSLbTlufw6SSvOoBlhGeNVq48C3elGtiyDUZ6niPUE+KfXmCz5yBQa9f1uRhbtfyUcQhGUGkKsZq36fTIKyH0hlURogoDPDxJTnyS8h9uuq2mFJRbpNhHdaomIfCvjgpMXkXV5+ZqACXyDp4i14S9rXJkjteDYhncPX44HJ79pITpyJrwE0s0g7RtGPUEYMWGu1SjsXBpg3gmAFLh4Ywsc2ydFLI1h/4XRP8YmfQEIKDgHWLkOCGH+VN61oAiX7uOdUBfnV/dKxxl8MznWoVSp/CpxGwqpWv2i+WLxNcjUxuJdqIIxXFKhyGfUGkqUnnGByOyA6aPr2taqjgH4Y2DmkpL5DQ4+kJ0al5aCw540XsoIZKNwuVG4hhABr9iINHGUMkEhVBYc1CBWWa53qEarPpyniT/wyR2FHeuwh+/ebVDIWVtXw8JRUf2HQFg0GWBg3F47Hx818NE2HqiED4IGHeVeim49t2bjiu8jMejAKgxpcr49/BVl6kIgsWQ5xpio2aZK1fBV5D2T2kv8Iwew2X6utEIeRz3KLwUkwT5kUUPz2sYr/CoN4RVKgtKpuRLa4tNxxxjOq8+K9VajmQA6Wa//2fGt1uW88x/qpuOFbB6PlzVmyEjyiby9ProC9neeolQDo9Wu9e45zrZctWs/wG2rILs6iDQLvzhODig1fwBHU6abOBF+GBzJfFjSE3fwNt47IzSMT8QILfpwOLgkDVlumELP/F616gJ6FQJ+E7IegAWPS6THbeJ0q/6jD4owkJfd9Z/UOSr5aj2ezxSkAytgbhYvM3Gi4/c6RViGyO2PhuyWm8OANdTUG9t2dTtnt0EIDskhTUrRcvmjSfvRB8nNC90GVdb5Agodh3EqL6aEsaeCmssZdKwxlpJsEC9yMb7zI+moG5HEjoDQmWXJFvaRD22S818G3GjtvKRg2pVuS3eQC2a6K58E3h5K3TcfogXSakAYvf07lbhOuslUFSrpG8Mnjq/6ca3af07eRV6Ggg1j4i9mX+7zpb5eEbqGy0VDxd3WGeRnBFqIRwDG11Ql4ZB7MG8IL6jcEiA/s/Dzp1YFV/dUQMJg4tJjMiJE79N61QnAp0zqu6m4x3K8njaDHU8NknuzavSsG3n+nAbtrYYjd4D06lHxl6eLP/ZXjaH/LatBXbT0ZPu7jcEIn0oLfa4UtI3ppMZuseTg4wgFc+rJgIY9LqZpTPv9CWTLVnAP87vfAGYmW8AhAlHe0U6mptydTaRzF4EcjP5FWgE+QDmX0LuESOTRv3dUieXJQ8JQcf4yDIqapHVTEJf+v7RKKh6r+2o9HhuWC45Rg7l0L7F2rajGXILnNQn49n++pEKelnLdHwaWIRRvmzbSSuc12ee6kgfV6p+Eh4JUjBcvo1mX2XM3l2OC5KaChPr/Z0AAto4hZGatNw6GIzwKmL8ijSIf+X8l1is0bfaP2Hq6Z5Wun8QjtIUxZHYsYElFgjs+AHdpEli3pXmiTi2mP8sH6icaW242xzekrP/JP5qC5GeZE/b/CwKPiAAFBuHowLyYA4Pqyf3yRjZmikWcMBQmKZXk2xneCz9Z8P6lXy8nQLi3s1Ucsf2r+2lcXssTSDstCcdDRNINvCSIAAA==';

      // ==========================================
      // 6. RENDERING FUNCTIONS
      // ==========================================
      function drawSky(ctx, time) {
        const skyGrad = ctx.createLinearGradient(0, -250, 0, GROUND_Y + 60);
        skyGrad.addColorStop(0.0, '#040104');
        skyGrad.addColorStop(0.32, '#130412');
        skyGrad.addColorStop(0.62, '#250712');
        skyGrad.addColorStop(0.88, '#16040a');
        skyGrad.addColorStop(1.0, '#0b0305');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-500, -400, WORLD_WIDTH + 1000, WORLD_HEIGHT + 800);

        // Subtle crimson atmospheric pulse in the upper center
        const pulse = 0.08 + Math.sin(time * 0.65) * 0.025;
        const glowGrad = ctx.createRadialGradient(
          WORLD_WIDTH / 2, WORLD_HEIGHT * 0.31, 40,
          WORLD_WIDTH / 2, WORLD_HEIGHT * 0.31, 820
        );
        glowGrad.addColorStop(0, `rgba(170, 12, 24, ${pulse * 1.9})`);
        glowGrad.addColorStop(0.5, `rgba(90, 8, 22, ${pulse})`);
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(-400, -400, WORLD_WIDTH + 800, WORLD_HEIGHT + 600);

        // Faint ambient embers / particles in sky
        for (const p of skyParticles) {
          const twinkle = 0.55 + 0.45 * Math.sin(time * 1.8 + p.phase);
          ctx.fillStyle = p.isRed
            ? `rgba(215, 45, 45, ${p.alpha * twinkle})`
            : `rgba(180, 130, 155, ${p.alpha * 0.65 * twinkle})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function drawProtester(ctx, time) {
        const img = protester.image;
        if (!img.complete || !img.naturalWidth || protester.x === null) return;
        const h = protester.height;
        const w = h * img.naturalWidth / img.naturalHeight;

        ctx.save();
        ctx.globalAlpha = protester.opacity;
        ctx.translate(protester.x, protester.centerY + Math.sin(time * 1.3) * 22); // bobbing
        ctx.rotate(Math.sin(time * 0.8) * 0.04); // gentle sway
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }

      function drawFog(ctx, time) {
        for (const f of fogBands) {
          const grad = ctx.createRadialGradient(
            f.x, f.y, f.width * 0.05,
            f.x, f.y, f.width * 0.55
          );
          grad.addColorStop(0, `rgba(48, 22, 30, ${f.alpha})`);
          grad.addColorStop(0.6, `rgba(28, 12, 20, ${f.alpha * 0.5})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, f.width * 0.55, f.height, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function drawTerrain(ctx) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(terrainPoints[0].x, WORLD_HEIGHT + 400);
        for (const p of terrainPoints) {
          ctx.lineTo(p.x, p.y);
        }
        ctx.lineTo(terrainPoints[terrainPoints.length - 1].x, WORLD_HEIGHT + 400);
        ctx.closePath();

        // Dark natural soil gradient
        const groundGrad = ctx.createLinearGradient(0, GROUND_Y - 10, 0, WORLD_HEIGHT + 160);
        groundGrad.addColorStop(0.0, '#2a221d');
        groundGrad.addColorStop(0.14, '#1e1815');
        groundGrad.addColorStop(0.45, '#141110');
        groundGrad.addColorStop(1.0, '#0a0808');
        ctx.fillStyle = groundGrad;
        ctx.fill();

        // Subtle rim light along the horizon edge of the soil
        ctx.strokeStyle = 'rgba(115, 42, 42, 0.25)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < terrainPoints.length; i++) {
          const p = terrainPoints[i];
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        ctx.restore();
      }

      function drawRocks(ctx) {
        for (const r of rocks) {
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.rot);

          // Ground shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.ellipse(2, r.size * r.squash * 0.45, r.size * 1.12, r.size * r.squash * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rock body
          const rockGrad = ctx.createLinearGradient(0, -r.size * r.squash, 0, r.size * r.squash);
          rockGrad.addColorStop(0, `rgb(${r.highlight}, ${r.highlight - 2}, ${r.highlight - 4})`);
          rockGrad.addColorStop(1, `rgb(${r.shade - 12}, ${r.shade - 14}, ${r.shade - 14})`);
          ctx.fillStyle = rockGrad;
          ctx.beginPath();
          ctx.ellipse(0, 0, r.size, r.size * r.squash, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
      }

      function drawGrass(ctx, time) {
        for (const patch of grassPatches) {
          const localGust = wind.strength * (0.75 + 0.25 * Math.sin(time * 2.3 + patch.x * 0.012));
          for (const b of patch.blades) {
            const sway = Math.sin(time * 1.7 + patch.phase + b.offsetX * 0.1) * 0.08 + localGust * 0.42;
            const bendX = Math.sin(b.baseAngle + sway) * b.height;
            const tipY = -Math.cos(b.baseAngle + sway) * b.height;

            const greenVal = Math.floor(62 + b.hueShift);
            ctx.strokeStyle = `rgb(36, ${greenVal}, 32)`;
            ctx.lineWidth = b.thickness;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(patch.x + b.offsetX, patch.y);
            ctx.quadraticCurveTo(
              patch.x + b.offsetX + bendX * 0.35,
              patch.y + tipY * 0.55,
              patch.x + b.offsetX + bendX,
              patch.y + tipY
            );
            ctx.stroke();
          }
        }
      }

      function drawWindEffects(ctx) {
        for (const p of windParticles) {
          if (p.alpha <= 0.01) continue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (p.isLeaf) {
            ctx.fillStyle = `rgba(68, 52, 42, ${p.alpha})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.65, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgba(170, 145, 140, ${p.alpha * 0.6})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * (1.2 + wind.strength * 2.5), p.size * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      function drawVignette(ctx) {
        const vig = ctx.createRadialGradient(
          viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.35,
          viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.78
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(2, 0, 2, 0.58)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // ==========================================
      // 7. UPDATE & MAIN ANIMATION LOOP
      // ==========================================
      function updateParticles(dt, time) {
        // Sky particles
        for (const p of skyParticles) {
          p.y += p.speedY * dt;
          p.x += (p.speedX + wind.strength * 45) * dt;
          if (p.y < -180) {
            p.y = GROUND_Y + 40;
            p.x = -200 + rand() * (WORLD_WIDTH + 400);
          }
          if (p.x > WORLD_WIDTH + 250) p.x = -220;
          if (p.x < -250) p.x = WORLD_WIDTH + 220;
        }

        // Fog drifting
        for (const f of fogBands) {
          f.x += (f.speed + wind.strength * 28) * dt;
          if (f.x - f.width * 0.55 > WORLD_WIDTH + 300) {
            f.x = -f.width * 0.55 - 200;
          }
        }

        // Wind dust & occasional leaves
        for (const p of windParticles) {
          const baseSpeed = p.isLeaf ? 110 : 180;
          p.x += (baseSpeed * (0.25 + wind.strength * 1.4)) * dt;
          p.y += Math.sin(time * 2.5 + p.phase) * (p.isLeaf ? 22 : 6) * dt;
          p.rot += p.vRot * dt * (0.4 + wind.strength);

          const targetAlpha = wind.strength > 0.2 ? Math.min(0.65, wind.strength * 0.75) : 0;
          p.alpha += (targetAlpha - p.alpha) * (1 - Math.exp(-2.2 * dt));

          if (p.x > WORLD_WIDTH + 180) {
            p.x = -180 - rand() * 200;
            p.y = GROUND_Y - 15 - rand() * 340;
          }
        }
      }

      
return {
  update(dt, t, w, h) { viewW = w; viewH = h; wind.update(dt); protester.update(dt); updateParticles(dt, t); },
  draw(c, t) { ctx = c; for (const f of [drawSky, drawProtester, drawFog, drawTerrain, drawRocks, drawGrass, drawWindEffects]) f(c, t); }
};
})();
