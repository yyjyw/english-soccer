// 잔디 타일을 굽는다: gcc -O2 tools/grassbake.c -lm -o /tmp/gb && /tmp/gb c.ppm n.ppm  (뒤에 webp 로 바꿔 assets/arena/ 에 둔다)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define N 2048
#define O 1024
static float Z[N*N],Cc[N*N][3],Nn[N*N][2],tmp[N*N],bl[N*N];
static unsigned s=77;static float r(){s=s*1664525u+1013904223u;return (s>>8)/16777216.f;}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
int main(int c,char**v){
  // 타일 한 변 1.5m. 1px = 0.73mm
  for(int i=0;i<N*N;i++){Z[i]=-1;Cc[i][0]=.20;Cc[i][1]=.25;Cc[i][2]=.11;}
  int B=95000;
  for(int b=0;b<B;b++){
    float x=r()*N,y=r()*N,a=r()*6.2832,L=26+r()*52,w=1.9f+r()*2.1f,bend=(r()-.5f)*1.5f,H=.35f+.65f*r();
    float hue=r(),lum=.72f+.5f*r(),dry=r()<.035f?1:0;
    float col[3]={.44f+.16f*hue,.90f,.24f+.10f*(1-hue)};if(dry){col[0]=.95;col[1]=.90;col[2]=.48;}
    int S=(int)(L*1.6f);
    for(int k=0;k<=S;k++){
      float t=(float)k/S,an=a+bend*t;x+=cosf(an)*L/S;y+=sinf(an)*L/S;
      float z=H*sinf(t*2.3f)*.95f+.04f,W=w*(1-powf(t,3.2f))*(.55f+.45f*fminf(1,t*5)),sl=cosf(t*2.3f);
      for(float q=-W;q<=W;q+=.5f){
        int X=((int)floorf(x-sinf(an)*q)+4*N)%N,Y=((int)floorf(y+cosf(an)*q)+4*N)%N,i=Y*N+X;float e=q/(W+.01f),zz=z-.03f*e*e;
        if(zz>Z[i]){Z[i]=zz;float g=lum*(.42f+.74f*t)*(1.08f-.22f*fabsf(e)+(fabsf(e)<.18f?.12f:0));
          for(int m=0;m<3;m++)Cc[i][m]=col[m]*g;
          Nn[i][0]=-sinf(an)*e*.62f-cosf(an)*sl*.42f;Nn[i][1]=cosf(an)*e*.62f-sinf(an)*sl*.42f;}
      }
    }
  }
  // 흐린 높이와 비교해 틈새를 어둡게
  int R=14;for(int i=0;i<N*N;i++)if(Z[i]<0)Z[i]=0;
  for(int y=0;y<N;y++){float a=0;for(int x=-R;x<=R;x++)a+=Z[y*N+(x+N)%N];for(int x=0;x<N;x++){tmp[y*N+x]=a/(2*R+1);a+=Z[y*N+(x+R+1)%N]-Z[y*N+(x-R+N)%N];}}
  for(int x=0;x<N;x++){float a=0;for(int y=-R;y<=R;y++)a+=tmp[((y+N)%N)*N+x];for(int y=0;y<N;y++){bl[y*N+x]=a/(2*R+1);a+=tmp[((y+R+1)%N)*N+x]-tmp[((y-R+N)%N)*N+x];}}
  double m[3]={0};
  for(int i=0;i<N*N;i++){float ao=cl(.72f+(Z[i]-bl[i])*1.35f,.22f,1.15f);for(int k=0;k<3;k++){Cc[i][k]*=ao;m[k]+=Cc[i][k];}}
  for(int k=0;k<3;k++)m[k]/=N*N;fprintf(stderr,"mean %f %f %f\n",m[0],m[1],m[2]);
  FILE*f=fopen(v[1],"wb"),*g=fopen(v[2],"wb");fprintf(f,"P6 %d %d 255\n",O,O);fprintf(g,"P6 %d %d 255\n",O,O);
  for(int y=0;y<O;y++)for(int x=0;x<O;x++){float q[6]={0};for(int j=0;j<4;j++){int i=(y*2+j/2)*N+x*2+j%2;for(int k=0;k<3;k++)q[k]+=Cc[i][k]/4;q[3]+=Nn[i][0]/4;q[4]+=Nn[i][1]/4;q[5]+=Z[i]/4;}
    // 평균이 0.4 가 되게: 색은 셰이더가 정한다
    for(int k=0;k<3;k++)fputc((int)cl(q[k]/m[k]*.4f*255,0,255),f);
    fputc((int)cl(q[3]*127+128,0,255),g);fputc((int)cl(q[4]*127+128,0,255),g);fputc((int)cl(q[5]*255,0,255),g);}
  fclose(f);fclose(g);}
